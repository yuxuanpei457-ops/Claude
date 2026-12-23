"""Who is who: body type, face and hair of every player and referee. All faces except the three star heads are invented."""
import random

def both(d):
    """'eyes/eye-scale-incr' -> the left and the right target"""
    out = {}
    for k, w in d.items():
        g, n = k.split('/'); out.update({f'{g}/l-{n}': w, f'{g}/r-{n}': w})
    return out

# m = (muscle, weight, height slider, proportions), race = caucasian, african, asian
# skin = (base A, base B, share of B, target colour of the cheek), hair = (kind, ...), line = the edge of the hair (skin.py), fade: 1 = shaved away towards the ears and the nape, less = fuller there
# brow = one of the styles in brows.py, iris = brown, hazel, grey or blue, beard = what he lets grow (GROW in skin.py), long: metres on the jaws, tip: how many times as long at the chin, shade: 0..1 how much of a shadow is left where he shaves
# face, sym = what makes this face his own; man: how much of MAN (below) comes on top
P = {}
def add(key, name, h, m, race, skin, hair, face=None, sym=None, body=None, age=.5, **k):
    P[key] = dict(name=name, h=h, m=m, race=race, skin=skin, hair=hair, face=face or {}, sym=both(sym or {}), body=body or {}, age=age, **{'beard': {}, **k})

LONG = {'measure/measure-lowerarm-length-incr': .35, 'measure/measure-upperarm-length-incr': .2, 'measure/measure-lowerleg-height-incr': .25}
# ---- 赤焰 ----
add('curry', '库里', 1.88, (.74, .42, .55, .85), (.35, .6, .05), ('dark', 'light1', .62, '#b67c5f'), ('photo',), head='curry', body={'torso/torso-vshape-incr': .35})
add('sga', '亚历山大', 2.01, (.76, .40, .70, .85), (.1, .9, 0), ('dark', 'light1', .22, '#845433'), ('photo',), head='sga', photo=.1, body={'torso/torso-vshape-incr': .4, **LONG})
add('wemby', '文班亚马', 2.11, (.66, .34, .85, .8), (.3, .7, 0), ('dark', 'light1', .6, '#b88868'), ('photo',), head='wemby', body={'torso/torso-vshape-incr': .25, **{k: v*2 for k, v in LONG.items()}, 'measure/measure-upperleg-height-incr': .3})
# long and even, a high narrow nose
add('gaoxiang', '高翔', 1.98, (.88, .47, .65, .9), (.2, .02, .78), ('light3', 'dark', .12, '#cf9b78'), ('groom', 'quiff', '#17110d'), line='soft', brow='straight', beard=dict(shade=.45),
    face={'head/head-rectangular': .6, 'head/head-scale-vert-incr': .35, 'nose/nose-greek-incr': .4, 'nose/nose-scale-vert-incr': .5, 'nose/nose-width1-decr': .4, 'nose/nose-width2-decr': .4, 'nose/nose-hump-incr': .3, 'chin/chin-height-incr': .3, 'chin/chin-width-incr': .2, 'mouth/mouth-scale-horiz-incr': .1},
    sym={'cheek/cheek-bones-incr': .3, 'cheek/cheek-volume-decr': .4, 'eyes/eye-height2-incr': .2}, body={'torso/torso-vshape-incr': .5})
# broad and square, a heavy brow, small eyes, a wide nose, full lips
add('maxiao', '马骁', 2.06, (.97, .55, .72, .9), (.08, .9, .02), ('dark', 'light1', .30, '#9a6644'), ('twists', .027), brow='bushy', beard=dict(side=1, must=1, chin=1, cheek=-.004, long=.0050, tip=1.5, shade=.3),
    face={'head/head-square': .8, 'head/head-scale-horiz-incr': .3, 'chin/chin-width-incr': .7, 'nose/nose-flaring-incr': .5, 'nose/nose-width3-incr': .6, 'nose/nose-scale-vert-decr': .3, 'nose/nose-volume-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .5, 'mouth/mouth-upperlip-volume-incr': .4, 'mouth/mouth-scale-horiz-incr': .2, 'eyebrows/eyebrows-trans-forward': .5, 'neck/neck-scale-horiz-incr': .3},
    sym={'cheek/cheek-volume-incr': .4, 'eyes/eye-scale-decr': .4, 'eyes/eye-eyefold-down': .5}, body={'torso/torso-vshape-incr': .6, 'torso/torso-muscle-pectoral-incr': .3, **LONG})
# young and narrow: a pointed chin, a small nose, large eyes, ears that stand out
add('songyu', '宋屿', 1.90, (.80, .44, .55, .9), (.1, 0, .9), ('light3', 'light1', .3, '#e2b89e'), ('groom', 'fringe', '#17110d'), line='young', brow='thin', beard=dict(shade=.18), man=.45,
    face={'head/head-oval': .7, 'head/head-scale-horiz-decr': .3, 'chin/chin-triangle': .4, 'chin/chin-width-decr': .4, 'nose/nose-scale-vert-decr': .15, 'nose/nose-scale-horiz-decr': .3, 'nose/nose-point-up': .4, 'mouth/mouth-scale-horiz-decr': .1, 'mouth/mouth-cupidsbow-incr': .4, 'eyebrows/eyebrows-trans-up': .3},
    sym={'eyes/eye-scale-incr': .4, 'cheek/cheek-volume-decr': .2, 'ears/ear-wing-incr': .5}, body={'torso/torso-vshape-incr': .4})
# round and wide: a high forehead, eyes far apart, a broad nose and mouth
add('heqing', '贺擎', 2.09, (1.0, .60, .75, .9), (0, 1, 0), ('dark', 'light1', .10, '#6d4229'), ('fur', .0045), brow='natural', beard=dict(shade=.75), man=.8,
    face={'head/head-round': .6, 'head/head-scale-horiz-incr': .4, 'head/head-fat-incr': .25, 'forehead/forehead-scale-vert-incr': .3, 'nose/nose-width2-incr': .5, 'nose/nose-width3-incr': .6, 'nose/nose-volume-incr': .5, 'nose/nose-point-width-incr': .5, 'mouth/mouth-scale-horiz-incr': .5, 'mouth/mouth-lowerlip-volume-incr': .6, 'mouth/mouth-upperlip-volume-incr': .5, 'mouth/mouth-lowerlip-height-incr': .3, 'neck/neck-scale-horiz-incr': .45, 'neck/neck-scale-depth-incr': .3},
    sym={'eyes/eye-trans-out': .4, 'eyes/eye-bag-incr': .4, 'ears/ear-scale-decr': .3, 'cheek/cheek-volume-incr': .25}, body={'torso/torso-vshape-incr': .55, 'torso/torso-muscle-dorsi-incr': .3, **LONG})
# ---- 苍狼 ----
# hard and angular: cheekbones, an eagle's nose, a cleft chin, light eyes
add('hanxiao', '韩啸', 1.91, (.82, .45, .55, .9), (.6, .05, .35), ('light1', 'dark', .12, '#cf9c7f'), ('groom', 'crop', '#2a1c12'), fade=.55, line='soft', brow='straight', iris='hazel', beard=dict(shade=.95),
    face={'head/head-diamond': .7, 'chin/chin-prominent-incr': .4, 'chin/chin-cleft-incr': .7, 'nose/nose-hump-incr': .6, 'nose/nose-width2-decr': .4, 'nose/nose-point-down': .3, 'nose/nose-scale-depth-incr': .3, 'mouth/mouth-scale-horiz-incr': .3, 'mouth/mouth-lowerlip-volume-decr': .2, 'mouth/mouth-upperlip-volume-decr': .3},
    sym={'cheek/cheek-bones-incr': .8, 'cheek/cheek-volume-decr': .5, 'eyes/eye-push1-in': .3}, body={'torso/torso-vshape-incr': .45})
# long and narrow: hollow cheeks, almond eyes, a long nose; a moustache and a beard round the chin
add('luyuan', '陆远', 2.03, (.93, .47, .68, .95), (.05, .95, 0), ('dark', 'light1', .22, '#82502f'), ('fur', .030), fade=.8, line='round', brow='arched', beard=dict(must=.8, chin=.95, long=.0042, tip=1.7, shade=.6), man=.9,
    face={'head/head-oval': .6, 'head/head-scale-horiz-decr': .5, 'head/head-scale-vert-incr': .4, 'nose/nose-scale-vert-incr': .5, 'nose/nose-width2-decr': .5, 'nose/nose-width3-decr': .4, 'nose/nose-hump-incr': .3, 'nose/nose-point-down': .4, 'chin/chin-triangle': .5, 'chin/chin-height-incr': .4},
    sym={'cheek/cheek-bones-incr': .9, 'cheek/cheek-inner-decr': .6, 'eyes/eye-corner2-up': .5}, body={'torso/torso-vshape-incr': .6, **LONG})
# a giant with the face of a boxer
add('baotie', '包铁', 2.13, (.92, .64, .85, .8), (1, 0, 0), ('light1', 'light3', .2, '#e6bca5'), ('groom', 'buzz', '#3d281a'), fade=.35, line='back', brow='bushy', iris='blue', beard=dict(shade=1),
    face={'head/head-square': .9, 'chin/chin-width-incr': .8, 'chin/chin-prominent-incr': .5, 'chin/chin-jaw-drop-incr': .3, 'nose/nose-hump-incr': .9, 'nose/nose-scale-depth-incr': .4, 'nose/nose-width1-incr': .5, 'nose/nose-point-width-incr': .4, 'nose/nose-trans-in': .25, 'eyebrows/eyebrows-trans-forward': .6, 'mouth/mouth-lowerlip-volume-decr': .2, 'neck/neck-scale-horiz-incr': .5, 'neck/neck-scale-depth-incr': .3},
    sym={'eyes/eye-push2-in': .4, 'eyes/eye-scale-decr': .3, 'ears/ear-scale-incr': .5, 'ears/ear-wing-incr': .6}, body={'torso/torso-vshape-incr': .3, **LONG})
# wide cheekbones over a narrow chin, slanting narrow eyes, a low broad nose
add('chengfeng', '程锋', 1.96, (.86, .46, .62, .9), (.12, .0, .88), ('light3', 'light1', .4, '#d6a98c'), ('groom', 'part', '#1b130e'), line='soft', brow='arched', beard=dict(patch=.55, must=.62, long=.0024, tip=1, shade=.45), man=.7,
    face={'head/head-invertedtriangular': .7, 'nose/nose-greek-decr': .3, 'nose/nose-width1-incr': .4, 'nose/nose-width3-incr': .5, 'nose/nose-curve-concave': .4, 'chin/chin-height-incr': .1, 'mouth/mouth-scale-horiz-incr': .4, 'mouth/mouth-lowerlip-volume-incr': .4, 'eyebrows/eyebrows-angle-up': .4},
    sym={'eyes/eye-corner2-up': .8, 'eyes/eye-eyefold-down': .5, 'eyes/eye-height2-decr': .4, 'cheek/cheek-bones-incr': .7}, body={'torso/torso-vshape-incr': .5})
# bald with a long full beard: a long skull, a strong brow, deep eyes, a big straight nose
add('ouyang', '欧阳岳', 2.08, (.96, .54, .74, .9), (.2, .75, .05), ('dark', 'light1', .42, '#a5704d'), ('bald',), brow='wild', beard=dict(side=1, must=1, chin=1, cheek=.003, long=.0075, tip=2.3, shade=.4),
    face={'head/head-rectangular': .7, 'head/head-back-scale-depth-incr': .3, 'forehead/forehead-trans-forward': .4, 'eyebrows/eyebrows-trans-forward': .6, 'eyebrows/eyebrows-trans-down': .3, 'nose/nose-greek-incr': .4, 'nose/nose-hump-incr': .4, 'nose/nose-scale-depth-incr': .3, 'nose/nose-width3-incr': .2, 'chin/chin-width-incr': .4, 'neck/neck-scale-horiz-incr': .35},
    sym={'eyes/eye-eyefold-down': .7, 'eyes/eye-push1-in': .3, 'cheek/cheek-volume-decr': .3, 'ears/ear-scale-incr': .4}, body={'torso/torso-vshape-incr': .55, **LONG})
# round and friendly
add('jiangbei', '江北', 1.93, (.82, .46, .58, .9), (.25, .1, .65), ('light3', 'dark', .15, '#bd8763'), ('groom', 'crew', '#17110c'), fade=.6, line='soft', brow='natural', beard=dict(shade=.35), man=.6,
    face={'head/head-round': .7, 'nose/nose-volume-incr': .5, 'nose/nose-width3-incr': .4, 'nose/nose-point-up': .4, 'nose/nose-scale-vert-decr': .3, 'chin/chin-width-incr': .3, 'chin/chin-height-decr': .2, 'mouth/mouth-lowerlip-volume-incr': .3, 'mouth/mouth-upperlip-volume-incr': .2, 'mouth/mouth-angles-up': .3},
    sym={'eyes/eye-trans-out': .3, 'eyes/eye-height1-incr': .3, 'cheek/cheek-volume-incr': .2, 'cheek/cheek-trans-up': .3}, body={'torso/torso-vshape-incr': .45})
# the face of a boy on a giant: round cheeks, a turned-up nose, very full lips, wide open eyes, a little beard on the chin
add('leiming', '雷鸣', 2.10, (.95, .58, .76, .9), (.2, .75, .05), ('dark', 'light1', .46, '#b98560'), ('fur', .046), fade=.8, line='round', brow='thin', beard=dict(must=.55, chin=.80, long=.0030, tip=1.7, shade=.3), man=.35,
    face={'head/head-oval': .3, 'head/head-fat-incr': .15, 'nose/nose-flaring-incr': .5, 'nose/nose-point-up': .5, 'nose/nose-curve-concave': .5, 'nose/nose-width3-incr': .4, 'mouth/mouth-upperlip-volume-incr': .7, 'mouth/mouth-lowerlip-volume-incr': .6, 'mouth/mouth-cupidsbow-incr': .5, 'chin/chin-height-decr': .2, 'chin/chin-prominent-decr': .2, 'eyebrows/eyebrows-trans-up': .5, 'eyebrows/eyebrows-angle-up': .3, 'neck/neck-scale-horiz-incr': .4},
    sym={'eyes/eye-scale-incr': .4, 'cheek/cheek-volume-incr': .4}, body={'torso/torso-vshape-incr': .5, **LONG})
# ---- 裁判 ----
add('ref0', '裁判', 1.84, (.58, .58, .5, .8), (1, 0, 0), ('mid1', 'light1', .3, '#e0b08c'), ('groom', 'neat', '#4b4640'), line='back', brow='wild', iris='grey', beard=dict(shade=.3), age=.62, man=.7,
    face={'head/head-square': .3, 'head/head-fat-incr': .4, 'chin/chin-width-incr': .3, 'neck/neck-double-incr': .3, 'nose/nose-hump-incr': .4, 'nose/nose-volume-incr': .3, 'nose/nose-point-down': .2}, sym={'eyes/eye-bag-incr': .6, 'cheek/cheek-volume-incr': .3})
add('ref1', '裁判', 1.88, (.62, .56, .55, .8), (.15, .8, .05), ('dark', 'light1', .35, '#a06c4a'), ('fur', .0035), fade=.5, line='back', brow='bushy', beard=dict(must=.8, long=.0030, tip=1, shade=.4), age=.6, man=.6,
    face={'head/head-round': .5, 'nose/nose-width2-incr': .3, 'nose/nose-width3-incr': .4, 'forehead/forehead-scale-vert-incr': .2, 'mouth/mouth-lowerlip-volume-incr': .3}, sym={'eyes/eye-bag-incr': .6, 'cheek/cheek-volume-incr': .2})
def bearded(p): b = p['beard']; return max(b.get(k, 0) for k in ('side', 'must', 'chin', 'patch')) > 0
SHOES = 'clothes/shoes06'                                    # only says how high the foot stands and which skin is out of sight; the shoes themselves are modelled in shoe.py
TEAM = {**{k: 0 for k in ('curry', 'sga', 'wemby', 'gaoxiang', 'maxiao', 'songyu', 'heqing')}, **{k: 1 for k in ('hanxiao', 'luyuan', 'baotie', 'chengfeng', 'ouyang', 'jiangbei', 'leiming')}}
KIT = [dict(color='#d62839'), dict(color='#1f6feb')]
# what each player wears besides the uniform
WEAR = dict(
    curry=dict(wrist=['.L']), sga=dict(band='#e4e4e6', sleeve=['.R'], sleevecol='#dcdde1'), wemby=dict(legsleeve=['.L', '.R'], legcol='#17181c'),
    maxiao=dict(band='#15161a', wrist=['.L', '.R'], wristcol='#15161a', sock='#17181c'), songyu=dict(wrist=['.R']), heqing=dict(legsleeve=['.R'], legcol='#dcdde1'),
    hanxiao=dict(band='#e4e4e6', wrist=['.R']), luyuan=dict(sleeve=['.R'], sleevecol='#15161a'), baotie=dict(sleeve=['.L'], sleevecol='#dcdde1', legsleeve=['.L', '.R'], legcol='#dcdde1'),
    ouyang=dict(wrist=['.L'], legsleeve=['.L'], legcol='#17181c', sock='#17181c'), jiangbei=dict(band='#15161a'), leiming=dict(wrist=['.L', '.R']))
# shoes: cut, pattern (0 diagonal quarter, 1 toe and heel, 2 fading dots), then the colours of upper, overlays, accent, midsole, outsole, lining with tongue, laces
KICKS = dict(
    curry=('low', 0, '#e2e4e8', '#c9ccd3', '#a81c2b', '#e6e5e0', '#a9783f', '#1c1d22', '#e4e4e4'), sga=('mid', 1, '#ddd7ca', '#b9b09f', '#1d1e23', '#e2ddd1', '#2a2b30', '#1d1e23', '#ddd7ca'),
    wemby=('high', 2, '#1d1e23', '#2c2e35', '#b81f30', '#e6e5e0', '#a81c2b', '#131418', '#24262c'), gaoxiang=('mid', 1, '#a81d2c', '#7c1521', '#dcdde1', '#e6e5e0', '#7c1521', '#17181c', '#e2e2e2'),
    maxiao=('high', 0, '#1b1c20', '#2b2c32', '#b98d33', '#1f2025', '#b98d33', '#141519', '#26272c'), songyu=('low', 2, '#e2e4e8', '#cfd2d8', '#c22a38', '#e6e5e0', '#c22a38', '#d7d8dc', '#e4e4e4'),
    heqing=('high', 1, '#d9dbe0', '#1d1e23', '#a81c2b', '#e6e5e0', '#1d1e23', '#1d1e23', '#d9dbe0'), hanxiao=('low', 0, '#e2e4e8', '#c6cbd6', '#1c4fa0', '#e6e5e0', '#a9783f', '#1b2030', '#e4e4e4'),
    luyuan=('mid', 0, '#18243f', '#101a30', '#d9dbe0', '#e6e5e0', '#a9783f', '#0f1526', '#dcdde1'), baotie=('high', 1, '#e0e2e6', '#aab2c2', '#1c4fa0', '#e6e5e0', '#1c4fa0', '#20283c', '#e4e4e4'),
    chengfeng=('low', 2, '#8fa3b8', '#6d8299', '#17233d', '#e6e5e0', '#17233d', '#17233d', '#dfe3e8'), ouyang=('high', 2, '#1b1c20', '#2b2d34', '#2a66c4', '#1f2025', '#2a66c4', '#131418', '#26272c'),
    jiangbei=('mid', 1, '#e2e4e8', '#1d1e23', '#1c4fa0', '#e6e5e0', '#a9783f', '#1d1e23', '#e4e4e4'), leiming=('high', 0, '#1d4c9c', '#153a7a', '#dcdde1', '#e6e5e0', '#153a7a', '#101a30', '#dcdde1'),
    ref0=('low', 1, '#17171a', '#1e1e22', '#1a1a1e', '#1b1b1e', '#141416', '#151518', '#1b1b1f'), ref1=('low', 1, '#17171a', '#1e1e22', '#1a1a1e', '#1b1b1e', '#141416', '#151518', '#1b1b1f'))
# how strongly each player is built on top of the general sliders: upper arms, forearms and wrists, legs, trunk. Set so that the girths are those of professionals
# (guard: upper arm 37 cm, forearm 30.5, wrist 17; centre: 43, 34, 19)
FIT = dict(curry=(.62, .90, .55, .45), songyu=(.60, .85, .55, .5), hanxiao=(.62, .85, .55, .5), jiangbei=(.66, .9, .6, .5), chengfeng=(.70, .95, .6, .55), gaoxiang=(.80, 1.05, .7, .65), sga=(.70, 1.1, .7, .5), luyuan=(.85, 1.15, .75, .7), maxiao=(.80, 1.05, .8, .7),
    ouyang=(.80, 1.05, .8, .7), heqing=(.70, .95, .8, .75), leiming=(.75, 1.0, .8, .7), baotie=(.65, .95, .7, .7), wemby=(.45, .85, .45, .4))
def strong(k):
    if k not in FIT: return {}
    a, f, l, t = FIT[k]
    return {**both({'armslegs/upperarm-muscle-incr': .75*a, 'armslegs/upperarm-shoulder-muscle-incr': .9*a, 'armslegs/lowerarm-muscle-incr': .95*f, 'armslegs/upperleg-muscle-incr': .9*l, 'armslegs/lowerleg-muscle-incr': .34*l}),
        'measure/measure-wrist-circ-incr': .38*f, 'measure/measure-ankle-circ-incr': .10*l, 'measure/measure-shoulder-dist-incr': .55*t, 'torso/torso-muscle-dorsi-incr': .55*t, 'torso/torso-muscle-pectoral-incr': .6*t, 'measure/measure-neck-circ-incr': .30*t}
# the faces that come out of the general sliders are boyish: a heavier brow, a broader jaw, leaner cheeks and thinner lips. p['man'] scales it
MAN = {'eyebrows/eyebrows-trans-forward': .40, 'eyebrows/eyebrows-trans-down': .30, 'chin/chin-bones-incr': .45, 'chin/chin-prominent-incr': .20, 'chin/chin-height-incr': .12, 'mouth/mouth-lowerlip-volume-decr': .25, 'mouth/mouth-upperlip-volume-decr': .20,
    'mouth/mouth-scale-horiz-incr': .20, 'nose/nose-scale-horiz-incr': .10, 'head/head-age-incr': .22, **both({'cheek/cheek-volume-decr': .30, 'cheek/cheek-bones-incr': .15})}
def man(k): p = P[k]; return {} if 'head' in p else {n: w*p.get('man', 1) for n, w in MAN.items()}
def uneven(k):
    """no face is the same on both sides"""
    if 'head' in P[k]: return {}
    r = random.Random('face '+k); out = {n % r.choice('lr'): w*(.3+.7*r.random()) for n, w in (('eyes/%s-eye-trans-up', .20), ('eyes/%s-eye-height2-incr', .22), ('eyes/%s-eye-eyefold-down', .25), ('cheek/%s-cheek-volume-decr', .22), ('cheek/%s-cheek-bones-incr', .20), ('ears/%s-ear-trans-up', .30), ('ears/%s-ear-wing-incr', .30), ('eyes/%s-eye-bag-incr', .20))}
    return {**out, 'nose/nose-trans-'+r.choice(('in', 'out')): .22*r.random(), 'mouth/mouth-trans-'+r.choice(('in', 'out')): .22*r.random()}
def relief(k): return 1.25 if k in FIT and k != 'wemby' else .9 if k in FIT else .3
def targets(mh, k):
    p = P[k]; mu, we, he, pr = p['m']; t = mh.macro(age=p['age'], muscle=mu, weight=we, height=he, proportions=pr, race=p['race'])
    for d in (p['face'], p['sym'], p['body'], strong(k), man(k), uneven(k)):
        for n, w in d.items():
            assert mh.has(n), n
            t[n] = t.get(n, 0)+w
    return t
