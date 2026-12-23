"""Blender 场景：清空、建网格、打光、出预览图。重力沿 -y，和游戏坐标一致。"""
import bpy, math, numpy as np
from mathutils import Matrix, Vector


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    import cycles
    try: bpy.ops.preferences.addon_enable(module='cycles')
    except Exception: pass
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.render.threads_mode = 'AUTO'
    s.gravity = (0, -9.81, 0); s.view_settings.view_transform = 'Standard'; s.view_settings.look = 'None'
    return s


def mesh(name, V, F, uv=None, mat=None, smooth=True, col=None):
    """V N×3，F 任意多边形列表或 M×k 数组，uv 为逐角坐标 (总角数×2) 或逐顶点 N×2"""
    me = bpy.data.meshes.new(name); V = np.asarray(V, np.float32)
    if isinstance(F, np.ndarray):
        n, k = F.shape; loops = F.reshape(-1).astype(np.int32); st = np.arange(n, dtype=np.int32) * k; tot = np.full(n, k, np.int32)
    else:
        tot = np.array([len(f) for f in F], np.int32); loops = np.concatenate([np.asarray(f, np.int32) for f in F]); st = np.concatenate([[0], np.cumsum(tot)[:-1]]).astype(np.int32)
    me.vertices.add(len(V)); me.vertices.foreach_set('co', V.reshape(-1)); me.loops.add(len(loops)); me.loops.foreach_set('vertex_index', loops); me.polygons.add(len(tot)); me.polygons.foreach_set('loop_start', st)
    try: me.polygons.foreach_set('loop_total', tot)
    except Exception: pass
    me.update(calc_edges=True); me.validate()
    if uv is not None:
        uv = np.asarray(uv, np.float32); uv = uv[loops] if len(uv) == len(V) and len(uv) != len(loops) else uv
        l = me.uv_layers.new(name='UVMap'); l.data.foreach_set('uv', uv.reshape(-1))
    if col is not None:
        a = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); c = np.ones((len(V), 4), np.float32); c[:, :np.shape(col)[1]] = col; a.data.foreach_set('color', c.reshape(-1))
    if smooth: me.polygons.foreach_set('use_smooth', np.ones(len(tot), bool))
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    if mat is not None: me.materials.append(mat)
    return ob


def attr(ob, name, v, domain='POINT'):
    v = np.asarray(v, np.float32); me = ob.data; ty = 'FLOAT' if v.ndim == 1 else 'FLOAT_VECTOR'; a = me.attributes.get(name) or me.attributes.new(name, ty, domain); a.data.foreach_set('value' if v.ndim == 1 else 'vector', v.reshape(-1)); return a


def verts(ob, evaluated=False):
    if evaluated:
        dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg); me = e.to_mesh(); a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); e.to_mesh_clear(); return a.reshape(-1, 3).astype(np.float64)
    me = ob.data; a = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', a); return a.reshape(-1, 3).astype(np.float64)


def polys(ob):
    me = ob.data; return [tuple(p.vertices) for p in me.polygons]


def simple(name, col, rough=0.6, metal=0.0, sss=0.0, emit=None):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (0.02, 0.007, 0.004); b.inputs['Subsurface Scale'].default_value = 1
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = 1
    return m


def sun(dirv, col, power, size=0.2):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.color = col; l.angle = size; o = bpy.data.objects.new('sun', l); bpy.context.scene.collection.objects.link(o); o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector(dirv).to_track_quat('Z', 'Y'); return o


def studio(bg=(0.20, 0.23, 0.30)):
    s = bpy.context.scene; w = bpy.data.worlds.new('w'); s.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (*bg, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    sun((0.55, 0.75, 0.75), (1, 0.93, 0.84), 3.0); sun((-0.8, 0.35, -0.6), (0.6, 0.78, 1), 2.4); sun((0.9, 0.2, -0.6), (1, 0.8, 0.6), 1.0)


def camera(target, dist, yaw=0.3, pitch=0.05, fov=28):
    s = bpy.context.scene; c = s.camera
    if not c: cd = bpy.data.cameras.new('cam'); c = bpy.data.objects.new('cam', cd); s.collection.objects.link(c); s.camera = c
    c.data.angle = math.radians(fov); c.data.clip_start = 0.01; t = Vector(target); d = Vector((math.sin(yaw) * math.cos(pitch), math.sin(pitch), math.cos(yaw) * math.cos(pitch)))
    z = d.normalized(); x = Vector((0, 1, 0)).cross(z).normalized(); y = z.cross(x); m = Matrix((x, y, z)).transposed().to_4x4(); m.translation = t + d * dist; c.matrix_world = m; return c


def shoot(path, w=700, h=900, samples=24, denoise=True):
    s = bpy.context.scene; s.render.resolution_x = w; s.render.resolution_y = h; s.render.resolution_percentage = 100; s.cycles.samples = samples; s.cycles.use_denoising = denoise; s.cycles.max_bounces = 4; s.cycles.use_adaptive_sampling = True
    s.render.image_settings.file_format = 'JPEG' if path.endswith('jpg') else 'PNG'; s.render.image_settings.quality = 88; s.render.filepath = path; bpy.ops.render.render(write_still=True)
