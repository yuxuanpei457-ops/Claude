"""Builds every player and referee and writes assets/human/*.json (see pack.py) and the shared textures.

    python build.py <makehuman data folder> <output folder> [key,key,...]      (with keys: only these, on top of the last full build)
Needs numpy, scipy, numba, pillow, scikit-image, pymeshlab, trimesh and embreex."""
import sys, os, json, time, pickle, hashlib
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from people import *
from scipy.spatial import cKDTree
import roster, skin, hair, stars, headfill, starface, gear, shoe, kit, cloth, settle, face
from garments import *
from pack import Pack, weights8
import brows
HEADS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/heads')
CACHE = os.environ.get('HUMAN_CACHE', '/tmp/human_cache')

def occlusion(pts, nrm, meshes, rays=64, far=.32, lift=.0016, seed=1):
    """share of the hemisphere that is open, 0..1"""
    import trimesh
    from trimesh.ray.ray_pyembree import RayMeshIntersector
    o = 0; V, F = [], []
    for v, t in meshes: V.append(v); F.append(t+o); o += len(v)
    I = RayMeshIntersector(trimesh.Trimesh(np.concatenate(V), np.concatenate(F), process=False)); r = np.random.default_rng(seed); acc = np.zeros(len(pts)); n = nrm
    a = np.where(np.abs(n[:, [1]]) < .9, [[0, 1., 0]], [[1., 0, 0]]); e1 = np.cross(n, a); e1 /= np.linalg.norm(e1, axis=1)[:, None]; e2 = np.cross(n, e1); g = (1+5**.5)/2
    for i in range(rays):
        u = (i+.5)/rays; ph = 2*np.pi*(i/g % 1)+r.random(len(pts))*.6; s, c = np.sqrt(u), np.sqrt(1-u); d = e1*(s*np.cos(ph))[:, None]+e2*(s*np.sin(ph))[:, None]+n*c
        loc, ir, _ = I.intersects_location(pts+n*lift, d, multiple_hits=False); hit = np.zeros(len(pts)); dist = np.linalg.norm(loc-pts[ir], axis=1); hit[ir] = np.clip(1-dist/far, 0, 1)**.7; acc += hit
    return 1-acc/rays

def drape(key, P, L):          # KEEP_KIT=1: only heads, hair or gear changed, the uniform of the last build still fits
    f = f'{CACHE}/{key}_kit.npz'; sig = json.dumps([roster.P[key]['m'], roster.P[key]['body'], roster.strong(key), roster.relief(key), roster.skull(key), roster.P[key]['face'], P.H, round(float(P.s), 6), hashlib.sha1(P.bv.round(4).tobytes()).hexdigest(), open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'garments.py')).read()], default=str)
    if os.path.exists(f):
        z = np.load(f, allow_pickle=True)
        if str(z['sig']) == sig or os.environ.get('KEEP_KIT'): return z['jx'], z['jt'], z['sx'], z['st']
    k = L['k']; sdf = SDF(P.bv, P.bt, np.array([-.5, .55, -.3])*k, np.array([.5, 1.80, .4])*k, .006, smooth=.004); a, jx, jt = drape_jersey(P.bv, P.bt, P.J, L, sdf); b, sx, st = drape_shorts(P.bv, P.J, L, sdf); np.savez(f, jx=jx, jt=jt, sx=sx, st=st, sig=sig); return jx, jt, sx, st

def cell(q, i):
    """move the texture coordinates into cell i of the face atlas"""
    q.uv = np.stack([(np.clip(q.uv[:, 0], .004, .996)+i % 4)/4, (np.clip(q.uv[:, 1], .004, .996)+1-i//4)/2], 1)

def locks(P, p, masks, band=None):
    """hair and beard that grow out of the skin"""
    kind, a, fade = p['hair'][0], [], p.get('fade', 1.0)
    if kind == 'groom': a.append(hair.fur(P, masks, scalp=hair.STYLES[p['hair'][1]]['under'], fade=fade))          # the short hair under the strips
    elif kind == 'fur': a.append(hair.fur(P, masks, scalp=p['hair'][1], fade=fade))
    elif kind == 'twists': a += [hair.fur(P, masks, scalp=.0036, fade=fade), hair.twists(P, masks, p['hair'][1], band=band)]          # cut short round the ears, long on top
    if roster.bearded(p): a.append(hair.fur(P, masks, beard=p['beard'].get('long', .0055), tip=p['beard'].get('tip', 1.4), name='beard'))
    return a

def character(root, key):
    p = roster.P[key]; coach = key.startswith('coach'); ref = coach or key.startswith('ref'); T = roster.targets(load(root), key); P = Person(root, T, p['h'], 'clothes/shoes01' if ref else roster.SHOES, roster.relief(key), roster.skull(key), roster.dome(key))
    if 'head' in p: stars.meet(P, p['head'], HEADS)
    k = P.H/1.98; out = dict(key=key, P=P); L = kit_levels(P.J, P.H); solid = []
    hid = np.zeros(len(P.bv), bool); team = roster.TEAM.get(key); C = roster.KIT[team] if team is not None else None
    if ref:
        c = P.wear('clothes/male_elegantsuit01' if coach else 'clothes/male_casualsuit06', .001); d = np.zeros(len(P.v), bool); d[c.tag['delete']] = True; hid |= d[P.m.bodyv]; sh = P.wear(P.shoes); d = np.zeros(len(P.v), bool); d[sh.tag['delete']] = True; hid |= d[P.m.bodyv]; hid |= P.bv[:, 1] < .05
        out['suit'] = gear.weld_normals(c); out['step'] = np.where(hid, .02, 0.) if coach else np.zeros(len(P.bv)); out['gear'] = gear.merge('gear', shoe.pair(P, roster.KICKS[key][0]))
    else:
        jx, jt, sx, st = drape(key, P, L); out['kit'], rep = kit.make(P, P.J, L, jx, jt, sx, st); out['rep'] = rep; hid |= kit.covered(P, P.J, L, jx, jt, sx, st); out['push'], out['step'], rep = settle.settle(P, out['kit'], L, hid); out['rep'] = rep; solid += [(jx, jt), (sx, st)]
        top = P.J['foot.L'][1]+.165*k; cl = roster.WEAR.get(key, {}); g = shoe.pair(P, roster.KICKS[key][0])
        for S in ('.L', '.R'): g.append(gear.sock(P, S, top, cl.get('legcol', '#15161a') if S in cl.get('legsleeve', []) else cl.get('sock', '#d9dade'), shoe.above(P, S, roster.KICKS[key][0])))
        hid |= (P.bv[:, 1] < top-.03) & (np.abs(P.bv[:, 0]) < .35)
        for S in cl.get('legsleeve', []): g.append(gear.leg_sleeve(P, S, cl.get('legcol', '#15161a')))
        for S in cl.get('wrist', []): g.append(gear.arm_band(P, S, 1.70, 1.93, cl.get('wristcol', '#dcdde1')))
        for S in cl.get('sleeve', []): g.append(gear.arm_band(P, S, .52, 1.94, cl.get('sleevecol', '#15161a'), off=.0032, kind=250))
        for q in g:
            if 'depth' in q.tag: out['step'] = np.maximum(out['step'], .012*cloth.sm(-.004, .008, q.tag['depth']))      # skin under socks, sleeves and bands steps back as well
        out['gear'] = g; own = [q for q in g if q.name.startswith('legsleeve') or q.name.startswith('band') and q.tag['col'][0, 3] == 250]
        if own: out['own'] = np.any([gear.under(P, q) for q in own], 0)
    # ---- head ----
    hc = out['haircol'] = p['hair'][2] if len(p['hair']) > 2 else '#120d0a'; hk = p['hair'][0]; band = roster.WEAR.get(key, {}).get('band')
    if 'head' in p: s, tone, cut = stars.head(P, p['head'], HEADS, (skin.neutral(root, p['skin'][0], 1024), skin.neutral(root, p['skin'][1], 1024), p['skin'][2])); out['star'] = s; u = p.get('photo', .5); out['tone'] = tone*u+skin.lin(skin.hexc(p['skin'][3]))*(1-u); hid_head = cut['cut'](P.bv); out['starcut'] = hid_head
    else:
        out['eyes'] = e = P.wear('eyes/high-poly'); e = out['eyes'] = e.sub(~(np.hypot(*(e.uv[e.t]-[.9355, .0664]).transpose(2, 0, 1)) < .075).all(1))       # without the clear front of the eye, which has no picture of its own
        b = P.wear('eyebrows/'+brows.CARD, .0004); l = P.wear('eyelashes/eyelashes01'); cell(b, brows.NAMES.index(p['brow'])); cell(l, len(brows.NAMES)); out['face'] = Part('face', *[np.concatenate([getattr(b, a), getattr(l, a)]) for a in ('v', 'n', 'uv', 'w')], np.concatenate([b.t, l.t+len(b.v)])); out['mouth'] = face.mouth(P); parts = []
        M, masks = skin.make_masks(root, p['beard'], p.get('line', 'line')); out['mask'] = np.round(M*255).astype(np.uint8); parts = locks(P, p, masks, band)
        if parts: out['hair'] = parts[0] if len(parts) == 1 else hair.join('hair', *parts)
        if hk == 'bald': out['crown'] = hair.crown(P, masks)
    if hk == 'groom': out['strips'] = hair.groom(P, masks, hair.STYLES[p['hair'][1]], p.get('fade', 1.0), gear.band_at(P) if band else None)
    if band: out['gear'].append(gear.headband(P, out['star'].v if 'star' in out else P.bv, band, press=[out[n] for n in ('star', 'hair') if n in out], share=45 if 'star' in out else 90, flare=.0035 if 'star' in out else .014))
    tight = [q for q in out['gear'] if 'depth' in q.tag] if isinstance(out['gear'], list) else []; wide = out['gear']
    if isinstance(out['gear'], list): wide = gear.merge('gear', [q for q in out['gear'] if q not in tight]); out['gear'] = gear.merge('gear', out['gear'])
    # ---- baked occlusion ----
    B = P.body(); vis = P.bt[~hid[P.bt].all(1)]; solid += [(P.bv, vis), (out['gear'].v, out['gear'].t)]
    if 'suit' in out: solid.append((out['suit'].v, out['suit'].t))
    if 'star' in out: solid = [(P.bv, vis[(out['starcut'][vis] < .05).all(1)])]+[s for s in solid if s[0] is not P.bv]+[(out['star'].v, out['star'].t)]
    if hk == 'twists': h = out['hair']; solid.append((h.v, h.t[h.tag['fur'][h.t[:, 0], 3] == 1]))          # not the thin layers of the short hair
    out['ao'] = {}
    for n in ('kit', 'gear', 'suit', 'star', 'eyes', 'hair', 'crown'):
        if n in out: out['ao'][n] = occlusion(out[n].v, out[n].n, solid, rays=48 if n != 'hair' else 16)
    if 'star' in out: solid = [(P.bv, vis)]+solid[1:-1]          # the neck is lit as if the body had its own head: no dark line where the photo head begins
    solid = [(wide.v, wide.t) if s[0] is out['gear'].v else s for s in solid]          # tight knitwear does not darken the skin at its edge
    out['ao']['body'] = occlusion(B.v, B.n, solid, rays=64); out['hid'] = hid;
    if 'star' in out: q = out['star'].tag; bt, bb = q['base']; out['ao']['star'] = out['ao']['star']*(1-q['soft'])+(out['ao']['body'][bt]*bb).sum(1)*q['soft']
    out['body'] = B; return out

def save_all(root, dst, keys):
    os.makedirs(dst, exist_ok=True); load(root); skin.places(root); chars = {}; t0 = time.time(); import multiprocessing as mp
    with mp.get_context('fork').Pool(min(len(keys), os.cpu_count())) as pool: done = pool.starmap(character, [(root, k) for k in keys], 1)
    for key, c in zip(keys, done):
        chars[key] = c; print(key, {n: (len(c[n].v), len(c[n].t)) for n in ('kit', 'gear', 'suit', 'hair', 'star', 'eyes', 'body') if n in c}, c.get('rep'), round(time.time()-t0, 1), flush=True)
    every = set(keys) == set(roster.P)
    if every: pickle.dump(chars, open(CACHE+'/chars.pkl', 'wb'))
    export(root, dst, chars, None if every else pickle.load(open(CACHE+'/numbers.pkl', 'rb'))); return chars

def beneath(c, h):
    """how far the body's own neck goes in under the photo head (it stays where the head is still see-through), and which of its corners can go"""
    B, q = c['body'], c['star']; near = np.where((h > -.05) & (h < .7))[0]; n = B.n[near]; f = q.tag['fade'][q.t].mean(1); loc, ir, it = stars.caster(q.v, q.t).intersects_location(B.v[near]+n*.03, -n, multiple_hits=True); d = np.linalg.norm(loc-B.v[near][ir]-n[ir]*.03, axis=1)-.03
    ok = (f[it] > .22) & (d < .045); deep = np.full(len(near), np.inf); fd = np.zeros(len(near)); o = np.argsort(-d[ok]); deep[ir[ok][o]] = d[ok][o]; fd[ir[ok][o]] = f[it[ok][o]]; hit = np.isfinite(deep)          # the first surface below the skin counts
    push = np.zeros(len(B.v)); push[near] = np.where(hit, np.maximum(deep, 0)+.0045, .010)*np.where(hit, cloth.sm(.22, .42, fd), cloth.sm(.10, .17, h[near])); gone = np.zeros(len(B.v), bool); gone[near] = hit & (fd > .62); gone |= h > .45; return push, gone

def split_of(root, rel):
    """which point of a fitted piece every one of its corners is"""
    M = Proxy(root, rel).mesh; return split(M.q, M.quv)[0]

def export(root, dst, chars, numbers=None):
    """numbers: how the last full build numbered the skin points that all share; then only these characters are written, to go with its shared.json"""
    m = load(root); B = next(iter(chars.values()))['body']; src = B.tag['src']; inv = -np.ones(len(m.base.v), int); inv[m.bodyv] = np.arange(len(m.bodyv)); pl = [c for k, c in chars.items() if 'kit' in c]; rf = [c for k, c in chars.items() if 'suit' in c]
    idx = {}; full = B.t; bi = inv[src]
    if pl: h = np.all([c['hid'] for c in pl], 0)[bi]; idx['player'] = full[~h[full].all(1)]
    if rf: h = np.all([c['hid'] for c in rf], 0)[bi]; idx['ref'] = full[~h[full].all(1)]
    under = {}
    for k, c in chars.items():
        if 'starcut' not in c and 'own' not in c: continue
        t = idx['player']
        if 'starcut' in c: under[k], gone = beneath(c, c['starcut'][bi]); t = t[~(gone[t].all(1) | (c['starcut'][bi][t] > .6).any(1))]; t = t[(c['starcut'][bi][t] < -.4).any(1) | stars.outside(B, t)]          # nothing of the body's own mouth is left behind the photo
        if 'own' in c: h = c['own'][bi]; t = t[~h[t].all(1)]
        idx[k] = t
    used = np.unique(np.concatenate([t.ravel() for t in idx.values()])) if numbers is None else numbers['used']; own = set(idx) if numbers is None else numbers['own']; mp = -np.ones(len(src), int); mp[used] = np.arange(len(used)); wi, wx = weights8(B.w[used])
    S = Pack(bones=DEF, parents=DPAR, ctrl=CTRL, cpar=CPAR, crep=[DI[CREP[c]] for c in CTRL], verts=len(used), ref=skin.REF.tolist(), headbox=skin.HEAD_BOX, neckbox=skin.NECK_BOX, masks=skin.layout(), atlas=kit.ATLAS, box=kit.BOX)
    S.add('uv', B.uv[used], 'u2', 2, 1.0); S.add('si', wi, 'u1', 4); S.add('sw', wx, 'u1', 4)
    tot = []
    if numbers is None: [S.add('idx_'+k, mp[t], 'u2', 1) for k, t in idx.items()]; tot = [('shared', *S.save(dst+'/shared.json'))]; pickle.dump(dict(used=used, own=own), open(CACHE+'/numbers.pkl', 'wb'))
    for key, c in chars.items():
        P, p, H = c['P'], roster.P[key], roster.P[key]['h']; r = P.rig or P
        K = Pack(key=key, name=p['name'], h=H, skin=[p['skin'][0], p['skin'][1], p['skin'][2]], tint=((c['tone'] if 'tone' in c else skin.lin(skin.hexc(p['skin'][3])))/skin.REF).round(4).tolist(), beard=(int(roster.bearded(p)), p.get('beard', {}).get('shade', 0)), mask='mask' in c, iris=p.get('iris', 'brown'), haircol=c['haircol'], hair=p['hair'][0], strips=dict(rows=hair.STYLES[p['hair'][1]]['rows'], base=hair.STYLES[p['hair'][1]]['under'], dark=hair.STYLES[p['hair'][1]].get('base', .5)) if 'strips' in c else None, scalp=dict(fur=1, twists=1, groom=1, bald=.10, photo=0)[p['hair'][0]], fade=p.get('fade', 1.0),
                 star=p.get('head'), shoe=roster.KICKS[key][1:], index='idx_'+(key if key in own else 'ref' if 'suit' in c else 'player'), headtop=float(P.headtop[1]/H))
        K.add('bind', P.bind/H, 'f4', 3); K.add('rest', P.rest/H, 'f4', 3); K.add('tq', np.array([quat(R) for R in P.tR]), 'f4', 4); K.add('faxis', r.faxis, 'f4', 3); K.add('tip', np.stack([P.N(r.tip['.L'])/H, P.N(r.tip['.R'])/H]), 'f4', 3)
        def geo(n, v, nr, ao): K.add(n+'_p', v/H, 'i2', 3, 1.1); K.add(n+'_n', np.concatenate([nr, ao[:, None]], 1), 'i1', 4, 1.0)
        bv = c['body'].v[used].copy()
        if 'starcut' in c:                                      # under the photo head the body's own neck goes on for a little, always deeper than the head is there (small holes in the head show skin)
            bv -= c['body'].n[used]*under[key][used][:, None]
        if 'push' in c: bv -= c['body'].n[used]*c['push'][bi[used]][:, None]
        bn, ba = c['body'].n[used], c['ao']['body'][used]
        if key.startswith('coach'):          # a list of his own: most of him is under the suit, and what nobody sees is not stored
            t = full[~c['hid'][bi][full].all(1)]; t = t[(mp[t] >= 0).all(1)]; seen = np.zeros(len(used), bool); seen[mp[t]] = True; bv, bn, ba = bv*seen[:, None], bn*seen[:, None], ba*seen; K.add('idx', mp[t], 'u2', 1)
        geo('body', bv, bn, ba)
        if 'step' in c: K.add('body_c', c['step'][bi[used]]/.03, 'u1', 1, 1.0)
        if 'star' in c: c = dict(c); c['star'], a, c['mouth'], D, X = starface.rig(P, c['star'], c['ao']['star'], p['head'], HEADS); c['ao'] = dict(c['ao'], star=a); names = starface.NAMES
        else: names = list(face.SHAPES); D, X = face.table(P, c, used, [('eyebrows/'+brows.CARD, split_of(root, 'eyebrows/'+brows.CARD)), ('eyelashes/eyelashes01', split_of(root, 'eyelashes/eyelashes01'))])
        if len(D):          # what the face can do
            D[:, :, :3] /= H; far = np.abs(D[:, :, :3]).max((0, 2)); K.h['meta']['fx'] = dict(n=len(D), names=names, far=far.round(6).tolist(), eye=((P.seat[2]['eye'] if P.seat else P.N(P.m.joints(P.hv)['eye.L____head']))/H).round(6).tolist())
            q8 = np.round(np.concatenate([D[:, :, :3]/far[None, :, None]*127, np.round(D[:, :, 3:]/1.6*127/4)*4], 2)).clip(-127, 127).astype(np.int8).transpose(1, 2, 0); K.add('fx', np.diff(q8, axis=2, prepend=np.int8(0)), 'i1'); [K.add(n+'_x', x, 'u2', 1) for n, x in X.items()]          # each number as the step from the one before: neighbours move alike
        for n in ('kit', 'gear', 'suit', 'hair', 'crown', 'star', 'eyes', 'face', 'mouth'):
            if n not in c: continue
            q = c[n]; geo(n, q.v, q.n, c['ao'].get(n, q.tag.get('ao', np.ones(len(q.v))))); i, x = weights8(q.w); K.add(n+'_si', i, 'u1', 4); K.add(n+'_sw', x, 'u1', 4); K.add(n+'_i', q.t, 'u2' if len(q.v) < 65536 else 'u4', 1)
            if n == 'hair': K.add(n+'_f', q.tag['fur'], 'u1', 4, 1.0); K.add(n+'_h', q.tag['head'], 'u2', 2, 1.0)
            elif n == 'gear': K.add(n+'_uv', q.uv, 'i2', 2, 2.0); K.add(n+'_c', q.tag['col'], 'u1', 4)
            elif n == 'mouth': K.add(n+'_c', q.tag['col'], 'u1', 4, 1.0)
            else: K.add(n+'_uv', q.uv, 'u2', 2, 1.0)
            if n == 'kit': K.add(n+'_k', np.concatenate([np.clip(q.tag['k']/[.25, .25, 1], 0, 1), np.zeros((len(q.v), 1))], 1), 'u2', 4, 1.0)
            if n == 'star': K.add(n+'_f', np.clip(np.concatenate([q.tag['own']/2, q.tag['fade'][:, None]], 1), 0, 1), 'u1', 4, 1.0)
        if 'strips' in c: g = c['strips']; col = lambda q, x: np.concatenate([q/H, x[:, None]*1.1], 1); K.add('strips_a', col(g['p'][:, :3], g['w']/.005), 'i2', 4, 1.1); K.add('strips_b', col(g['p'][:, 3:6], g['seed']), 'i2', 4, 1.1); K.add('strips_c', col(g['p'][:, 6:], g['occ']), 'i2', 4, 1.1); K.add('strips_n', np.concatenate([g['n'], g['edge'][:, None]], 1), 'i1', 4, 1.0)
        tot.append((key, *K.save(f'{dst}/{key}.json')))
        if 'head' in p: headfill.write(os.path.join(HEADS, p['head']+'_head.jpg'), f'{dst}/head_{p["head"]}.jpg')
        if 'mask' in c: h, w = c['mask'].shape[:2]; Image.fromarray(c['mask']).resize((w//2, h//2), Image.BOX).save(f'{dst}/mask_{key}.jpg', quality=90, subsampling=0)          # where his hair and his beard grow
    print('files', [(n, a//1024, b//1024) for n, a, b in tot], 'total KB', sum(b for _, _, b in tot)//1024); return tot

if __name__ == '__main__':
    root, dst = sys.argv[1:3]; keys = sys.argv[3].split(',') if len(sys.argv) > 3 else list(roster.P); os.makedirs(CACHE, exist_ok=True); save_all(root, dst, keys)
