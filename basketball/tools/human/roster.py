"""Who is who: body type, face and hair of every player and referee. All faces except the three star heads are invented."""

def both(d):
    """'eyes/eye-scale-incr' -> the left and the right target"""
    out = {}
    for k, w in d.items():
        g, n = k.split('/'); out.update({f'{g}/l-{n}': w, f'{g}/r-{n}': w})
    return out

# m = (muscle, weight, height slider, proportions), race = caucasian, african, asian
# skin = (base A, base B, share of B, target colour of the cheek), hair = (kind, ...), brow / iris / beard = look, fade: 1 = shaved away towards the ears and the nape, less = fuller there
P = {}
def add(key, name, h, m, race, skin, hair, face=None, sym=None, body=None, age=.5, **k):
    P[key] = dict(name=name, h=h, m=m, race=race, skin=skin, hair=hair, face=face or {}, sym=both(sym or {}), body=body or {}, age=age, **k)

LONG = {'measure/measure-lowerarm-length-incr': .35, 'measure/measure-upperarm-length-incr': .2, 'measure/measure-lowerleg-height-incr': .25}
# ---- 赤焰 ----
add('curry', '库里', 1.88, (.74, .42, .55, .85), (.35, .6, .05), ('dark', 'light1', .62, '#b67c5f'), ('photo',), head='curry', body={'torso/torso-vshape-incr': .35})
add('sga', '亚历山大', 2.01, (.76, .40, .70, .85), (.1, .9, 0), ('dark', 'light1', .22, '#845433'), ('photo',), head='sga', photo=.1, body={'torso/torso-vshape-incr': .4, **LONG})
add('wemby', '文班亚马', 2.11, (.66, .34, .85, .8), (.3, .7, 0), ('dark', 'light1', .6, '#b88868'), ('photo',), head='wemby', body={'torso/torso-vshape-incr': .25, **{k: v*2 for k, v in LONG.items()}, 'measure/measure-upperleg-height-incr': .3})
add('gaoxiang', '高翔', 1.98, (.88, .47, .65, .9), (.25, .05, .7), ('light3', 'dark', .12, '#d29f83'), ('groom', 'quiff', '#17110d'), brow='eyebrow001', beard=(0, 0, .15),
    face={'head/head-rectangular': .35, 'chin/chin-width-incr': .25, 'nose/nose-hump-incr': .25, 'nose/nose-scale-vert-incr': .2, 'eyebrows/eyebrows-trans-down': .3}, sym={'eyes/eye-height2-incr': .3, 'cheek/cheek-bones-incr': .35}, body={'torso/torso-vshape-incr': .5})
add('maxiao', '马骁', 2.06, (.97, .55, .72, .9), (.08, .9, .02), ('dark', 'light1', .30, '#9a6644'), ('twists', .027), brow='eyebrow004', beard=(1, 0, 0),
    face={'head/head-square': .5, 'chin/chin-width-incr': .4, 'nose/nose-width2-incr': .3, 'mouth/mouth-lowerlip-volume-incr': .2, 'neck/neck-scale-horiz-incr': .3}, sym={'cheek/cheek-bones-incr': .3, 'eyes/eye-eyefold-down': .3}, body={'torso/torso-vshape-incr': .6, 'torso/torso-muscle-pectoral-incr': .3, **LONG})
add('songyu', '宋屿', 1.90, (.80, .44, .55, .9), (.1, 0, .9), ('light3', 'light1', .3, '#dcae93'), ('groom', 'fringe', '#17110d'), brow='eyebrow002', beard=(0, 0, 0),
    face={'head/head-oval': .5, 'chin/chin-height-decr': .1, 'nose/nose-scale-horiz-decr': .2, 'mouth/mouth-angles-up': .25}, sym={'eyes/eye-scale-incr': .2, 'cheek/cheek-volume-decr': .3}, body={'torso/torso-vshape-incr': .4})
add('heqing', '贺擎', 2.09, (1.0, .60, .75, .9), (0, 1, 0), ('dark', 'light1', .10, '#8a5536'), ('fur', .0045), brow='eyebrow008', beard=(.0, 1, .5),
    face={'head/head-square': .35, 'forehead/forehead-scale-vert-incr': .25, 'nose/nose-width3-incr': .3, 'chin/chin-jaw-drop-incr': .2, 'neck/neck-scale-horiz-incr': .45, 'neck/neck-scale-depth-incr': .3}, sym={'eyes/eye-bag-incr': .25}, body={'torso/torso-vshape-incr': .55, 'torso/torso-muscle-dorsi-incr': .3, **LONG})
# ---- 苍狼 ----
add('hanxiao', '韩啸', 1.91, (.82, .45, .55, .9), (.6, .05, .35), ('light1', 'dark', .12, '#d3a286'), ('groom', 'crop', '#2a1c12'), fade=.55, brow='eyebrow001', beard=(0, .0, .55),
    face={'head/head-diamond': .4, 'chin/chin-prominent-incr': .25, 'nose/nose-greek-incr': .3, 'mouth/mouth-angles-up': .2}, sym={'cheek/cheek-bones-incr': .3}, body={'torso/torso-vshape-incr': .45})
add('luyuan', '陆远', 2.03, (.93, .47, .68, .95), (.05, .95, 0), ('dark', 'light1', .22, '#8f5a38'), ('fur', .030), fade=.8, brow='eyebrow011', beard=(1, 0, 0),
    face={'head/head-oval': .5, 'nose/nose-scale-vert-incr': .3, 'nose/nose-width2-decr': .2, 'chin/chin-triangle': .3}, sym={'cheek/cheek-bones-incr': .5, 'cheek/cheek-inner-decr': .3}, body={'torso/torso-vshape-incr': .6, **LONG})
add('baotie', '包铁', 2.13, (.92, .64, .85, .8), (1, 0, 0), ('light1', 'light3', .2, '#e6bca5'), ('groom', 'buzz', '#3d281a'), fade=.35, brow='eyebrow004', beard=(0, .0, 1),
    face={'head/head-square': .6, 'chin/chin-width-incr': .5, 'chin/chin-prominent-incr': .3, 'nose/nose-hump-incr': .5, 'nose/nose-scale-depth-incr': .3, 'neck/neck-scale-horiz-incr': .5, 'neck/neck-scale-depth-incr': .3}, sym={'eyes/eye-push2-in': .3}, body={'torso/torso-vshape-incr': .3, **LONG})
add('chengfeng', '程锋', 1.96, (.86, .46, .62, .9), (.15, .0, .85), ('light3', 'light1', .4, '#dbb097'), ('groom', 'part', '#1b130e'), brow='eyebrow008', beard=(0, 0, .3),
    face={'head/head-invertedtriangular': .4, 'nose/nose-point-up': .2, 'chin/chin-height-incr': .2, 'mouth/mouth-scale-horiz-incr': .2}, sym={'eyes/eye-corner2-up': .3, 'cheek/cheek-volume-decr': .3}, body={'torso/torso-vshape-incr': .5})
add('ouyang', '欧阳岳', 2.08, (.96, .54, .74, .9), (.2, .75, .05), ('dark', 'light1', .42, '#a87250'), ('bald',), brow='eyebrow012', beard=(1, 0, 0),
    face={'head/head-rectangular': .5, 'nose/nose-hump-incr': .2, 'nose/nose-width3-incr': .2, 'neck/neck-scale-horiz-incr': .35, 'forehead/forehead-trans-forward': .2}, sym={'eyes/eye-eyefold-down': .4, 'cheek/cheek-volume-decr': .3}, body={'torso/torso-vshape-incr': .55, **LONG})
add('jiangbei', '江北', 1.93, (.82, .46, .58, .9), (.3, .1, .6), ('light3', 'dark', .15, '#cb9a7e'), ('groom', 'crew', '#17110c'), fade=.6, brow='eyebrow004', beard=(0, .6, .2),
    face={'head/head-round': .3, 'nose/nose-width2-incr': .2, 'chin/chin-width-incr': .2, 'mouth/mouth-lowerlip-volume-incr': .2}, sym={'eyes/eye-scale-incr': .15}, body={'torso/torso-vshape-incr': .45})
add('leiming', '雷鸣', 2.10, (.95, .58, .76, .9), (.2, .75, .05), ('dark', 'light1', .46, '#b07a55'), ('fur', .046), fade=.8, brow='eyebrow011', beard=(0, 1, .6),
    face={'head/head-oval': .3, 'nose/nose-flaring-incr': .3, 'mouth/mouth-upperlip-volume-incr': .2, 'neck/neck-scale-horiz-incr': .4, 'chin/chin-height-incr': .2}, sym={'eyes/eye-trans-out': .2}, body={'torso/torso-vshape-incr': .5, **LONG})
# ---- 裁判 ----
add('ref0', '裁判', 1.84, (.58, .58, .5, .8), (1, 0, 0), ('mid1', 'light1', .3, '#e0b08c'), ('groom', 'neat', '#4b4640'), brow='eyebrow004', beard=(0, 0, .3), age=.62,
    face={'head/head-square': .3, 'head/head-fat-incr': .2, 'chin/chin-width-incr': .2, 'nose/nose-hump-incr': .3}, sym={'eyes/eye-bag-incr': .5})
add('ref1', '裁判', 1.88, (.62, .56, .55, .8), (.15, .8, .05), ('dark', 'light1', .35, '#a06c4a'), ('fur', .0035), fade=.5, brow='eyebrow012', beard=(0, 0, .3), age=.6,
    face={'head/head-round': .3, 'nose/nose-width2-incr': .2}, sym={'eyes/eye-bag-incr': .4})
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
def relief(k): return 1.25 if k in FIT and k != 'wemby' else .9 if k in FIT else .3
def targets(mh, k):
    p = P[k]; mu, we, he, pr = p['m']; t = mh.macro(age=p['age'], muscle=mu, weight=we, height=he, proportions=pr, race=p['race'])
    for d in (p['face'], p['sym'], p['body'], strong(k), man(k)):
        for n, w in d.items():
            assert mh.has(n), n
            t[n] = t.get(n, 0)+w
    return t
