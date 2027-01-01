"""十位角色各自的长相：体型、头型目标、五官位置、妆色、眼睛。身体和衣服在 heroes/ 里。
hum 给 Human，targets 是 MakeHuman 的变形目标，face 给 Face，paint/iris/lash 给对应的画法。没写的用同性别的默认值。"""

HUM_F = dict(muscle=0.44, weight=0.36, height=1.76, head=1.26, legs=1.08, hand=1.10, neck=0.88, neckr=0.98, waist=0.92, abd=0.52, elbow=0.55, cup=0.22, armr=1.05, legr=1.04, foot=1.04)
HUM_M = dict(muscle=0.60, weight=0.44, height=1.80, head=1.22, legs=1.05, hand=1.12, neck=0.90, waist=0.96, abd=0.52, elbow=0.50, armr=1.04, legr=1.04, foot=1.05)
TGT_F = {'nose/nose-scale-horiz-decr': 0.5, 'nose/nose-scale-vert-decr': 0.5, 'nose/nose-scale-depth-decr': 0.3, 'nose/nose-point-up': 0.4, 'mouth/mouth-scale-horiz-decr': 0.5, 'mouth/mouth-scale-depth-decr': 0.5, 'mouth/mouth-angles-up': 0.5, 'chin/chin-triangle': 0.4, 'cheek/cheek-volume-inflate': 0.3, 'head/head-oval': 0.3, 'mouth/mouth-laugh-lines-in': 0.4}
TGT_M = {'nose/nose-scale-vert-decr': 0.25, 'nose/nose-scale-horiz-decr': 0.3, 'mouth/mouth-laugh-lines-in': 0.4, 'chin/chin-triangle': 0.2, 'mouth/mouth-angles-up': 0.3}
FACE_F = dict(w=0.0246, hu=0.0158, hl=0.0114, ex=0.0396, ey=-0.0020, lift=0.0030, mouthw=0.96, mouthy=0.0070, liph=0.86, smile=0.0046, jaw=0.90, chin=0.009, slim=0.94)
FACE_M = dict(w=0.0208, hu=0.0102, hl=0.0066, ex=0.0378, lift=0.0032, nosew=0.90, nosez=0.95, nosey=0.002, mouthw=0.90, mouthy=0.002, liph=0.84, smile=0.0022, jaw=0.98, chin=0.002, cheek=0.0010, recess=0.0055, brow=0.0012)
PAINT_F = dict(lipk=0.62)
PAINT_M = dict(lip='#b8706a', lipk=0.42, liner='#241814', linerk=0.75, shadek=0.24, brow='#2e221e', browt=0.0040, browy=0.0226, browa=0.0042, browl=0.049, browin=0.0125, blushk=0.16, crease=0.45, wing=0.25, low=0.25)
LASH_M = dict(up=0.0040, lo=0)

WHO = dict(
    # 裁月：利落的猫眼，嘴角带一点笑
    caiyue=dict(sex=0, skin='#eebfa2', hum=dict(muscle=0.52, weight=0.35, legs=1.10, shoulder=0.99), targets={'chin/chin-triangle': 0.7}, face=dict(w=0.0250, hu=0.0146, hl=0.0106, lift=0.0060, peak=-0.10, jaw=0.88, smile=0.0052, cheek=0.0010),
                paint=dict(lip='#c0393e', lipk=0.74, tint='#c8404a', tintk=0.40, brow='#33222a', browa=0.0070, brown=0.0006, browt=0.0028, liner='#23141a', wing=1.3, blushk=0.24), iris=dict(col=('#360a10', '#a82a2c', '#f27a5c'), r=0.0144), lashc='#1c1016'),
    # 绣离：安静温柔，眉眼平缓
    xiuli=dict(sex=0, skin='#f2c8ae', hum=dict(muscle=0.48, weight=0.36, legs=1.09, shoulder=0.98), face=dict(lift=0.0020, hu=0.0152, hl=0.0112, smile=0.0040), paint=dict(lip='#c4607a', tint='#a868b8', tintk=0.28, brow='#4a3058', browa=0.0048, browy=0.0276, liner='#2a1a34', blush='#ee7f86'), iris=dict(col=('#221050', '#7a4ad0', '#d8a8ff'), r=0.0149), lashc='#2a1a3a'),
    # 焰棠：圆脸大眼的小姑娘，雀斑，爱笑
    yantang=dict(sex=0, skin='#f4c9ac', hum=dict(muscle=0.44, weight=0.38, height=1.70, legs=1.06, shoulder=0.97, head=1.32), targets={'cheek/cheek-volume-inflate': 0.55, 'head/head-round': 0.4, 'head/head-oval': 0.0}, face=dict(w=0.0252, hu=0.0174, hl=0.0126, lift=0.0010, smile=0.0066, cheek=0.0024, jaw=0.94, chin=0.008, mouthw=1.0, slim=0.95),
                 paint=dict(lip='#d8606a', brow='#9a4a5c', browa=0.0056, browy=0.0290, browt=0.0033, liner='#4a2036', blushk=0.42, freck=0.45, line='#8a3a40'), iris=dict(col=('#6a1436', '#e0487a', '#ffc890'), r=0.0164), lashc='#4a2036'),
    # 灯夜：成熟从容，眼睑微垂
    dengye=dict(sex=0, skin='#efbf9c', hum=dict(muscle=0.42, weight=0.40, height=1.74), face=dict(w=0.0246, hu=0.0138, hl=0.0104, lift=0.0034, smile=0.0046), paint=dict(lip='#bf5550', tint='#9a5a8a', tintk=0.28, brow='#5a3826', browa=0.0060, liner='#33211e'), iris=dict(col=('#5a2408', '#d07a1c', '#ffd870'), r=0.0140), lashc='#33211e'),
    # 鸢飞：晒黑的弓手，浓眉、雀斑、绿眼睛
    yuanfei=dict(sex=0, skin='#dca07a', hum=dict(muscle=0.54, weight=0.36, legs=1.10, shoulder=1.01), targets={'chin/chin-triangle': 0.2}, face=dict(hu=0.0152, hl=0.0112, smile=0.0062, jaw=0.95, cheek=0.0024), paint=dict(lip='#c46a58', brow='#4a2c1c', browt=0.0038, browa=0.0052, freck=0.75, liner='#33221a', blush='#e07050'), iris=dict(col=('#0c3a28', '#2f9a62', '#b8f0b0'), r=0.0149), lashc='#33221a'),
    # 铃霜：清冷的银发，脸颊有冻出来的红
    lingshuang=dict(sex=0, skin='#f2cbb8', face=dict(hu=0.0146, hl=0.0108, lift=0.0030, smile=0.0040), paint=dict(lip='#cf7074', brow='#7d86a0', liner='#33303f', blush='#f08480', blushk=0.42, tint='#7a9ad8', tintk=0.20, line='#7a4648'), iris=dict(col=('#12305a', '#4088d0', '#b4e8ff'), r=0.0143), lashc='#3a3a52'),
    # 砚秋：清秀的书生，细长眼
    yanqiu=dict(sex=1, skin='#e8b998', hum=dict(muscle=0.44, weight=0.36, height=1.82, shoulder=1.03, waist=0.94), targets={'head/head-oval': 0.6, 'chin/chin-triangle': 0.7}, face=dict(w=0.0214, hu=0.0106, hl=0.0068, lift=0.0046, jaw=0.93, smile=0.0030), paint=dict(brow='#1e1c22', browt=0.0034, browa=0.0050, liner='#1a1a22', linerk=0.9, lip='#b8766a', lipk=0.48, blushk=0.20), iris=dict(col=('#141c26', '#3c6484', '#a8d4e8'), r=0.0108), lashc='#1a1a22', lash=dict(up=0.0044)),
    # 铁昀：古铜色的铁匠，粗眉，咧嘴笑
    tieyun=dict(sex=1, skin='#b67a55', hum=dict(muscle=0.98, weight=0.55, height=1.84, head=1.17, hand=1.18, neck=0.96, neckr=1.10, shoulder=1.10, chest=1.05, armr=1.10, legs=1.02), targets={'head/head-square': 0.35, 'chin/chin-triangle': 0.0, 'chin/chin-bones-out': 0.3}, face=dict(w=0.0202, hu=0.0096, hl=0.0062, jaw=1.02, smile=0.0046, lift=0.0022, brow=0.0022),
                paint=dict(brow='#2a1c16', browt=0.0050, browy=0.0210, brown=0.0022, lip='#a45a48', blushk=0.14), iris=dict(col=('#2a120a', '#8a4a1c', '#f0a040'), r=0.0104), lashc='#1c1210', lash=dict(up=0.0036)),
    # 醉川：红鼻头的老顽童，眯眼笑
    zuichuan=dict(sex=1, skin='#e0a47a', hum=dict(muscle=0.55, weight=1.22, old=0.35, height=1.66, head=1.26, hand=1.20, neck=0.72, neckr=1.02, shoulder=1.04, legs=0.92, torso=1.0, armr=1.08, legr=0.94, abd=0.62, elbow=0.55, waist=1.0), targets={'stomach/stomach-pregnant-incr': 1.05, 'head/head-round': 0.6, 'chin/chin-triangle': 0.0, 'nose/nose-scale-horiz-decr': 0.0, 'nose/nose-volume-potato': 0.6, 'cheek/cheek-volume-inflate': 0.5}, face=dict(w=0.0198, hu=0.0080, hl=0.0046, smile=0.0052, cheek=0.0044, nosew=1.05, lift=-0.0010),
                  paint=dict(brow='#e8e2d8', browt=0.0052, browa=0.0066, browy=0.0240, blushk=0.42, blush='#e0503a', lip='#b86a58'), iris=dict(col=('#2a1a10', '#7a5230', '#e8c088'), r=0.0098), lashc='#5a463a', lash=dict(up=0.0030)),
    # 陶垣：陶土巨人，方脸粗眉，眼里有炉火
    taoyuan=dict(sex=1, skin='#b0633a', hum=dict(muscle=1.0, weight=0.95, height=1.86, head=1.08, hand=1.62, foot=1.30, neck=0.55, neckr=1.45, shoulder=1.30, chest=1.26, waist=1.20, hips=1.12, armr=1.42, legr=1.30, legs=0.86, torso=1.02, arm=1.02, abd=0.66, elbow=0.62), targets={'head/head-square': 1.0, 'chin/chin-triangle': 0.0, 'chin/chin-bones-out': 0.8, 'chin/chin-width-max': 0.6, 'nose/nose-scale-horiz-decr': 0.0}, face=dict(w=0.0212, hu=0.0104, hl=0.0064, jaw=1.04, brow=0.0040, lift=0.0014, nosew=1.0, smile=0.0030),
                 paint=dict(brow='#5a2c18', browt=0.0010, lip='#8a4430', blushk=0.0, linerk=1.0, redk=0.4), iris=dict(col=('#a83c08', '#ff9a24', '#ffe89a'), r=0.0112), lashc='#241410', lash=dict(up=0.0034)),
)


def get(hid):
    """合并默认值，返回一个人的全部设定"""
    q = WHO[hid]; m = q['sex']; j = lambda a, k: {**a, **q.get(k, {})}; return dict(sex=m, skin=q['skin'], lashc=q['lashc'], hum=j(HUM_M if m else HUM_F, 'hum'), targets=j(TGT_M if m else TGT_F, 'targets'), face=j(FACE_M if m else FACE_F, 'face'), paint=j(PAINT_M if m else PAINT_F, 'paint'), iris=q['iris'], lash=j(LASH_M if m else {}, 'lash'))
