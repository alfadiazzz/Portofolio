"""Models and renders the two Contact hands (human + robot), nothing imported.

  Blender -b --factory-startup -P scripts/blender/hands.py -- human|robot OUT_DIR [frames] [width] [samples] [only_frame]

One skeleton drives both. `pose(t)`: t=0 relaxed, t=1 reaching. Units are centimetres, hand along +X,
back of the hand +Z, thumb side -Y (towards the camera). The robot is rendered like this too and
mirrored when the sprite is packed (scripts/hand-sprites.mjs).
"""
import math
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
WHICH, OUT = argv[0], argv[1]
FRAMES = int(argv[2]) if len(argv) > 2 else 20
WIDTH = int(argv[3]) if len(argv) > 3 else 1000
SAMPLES = int(argv[4]) if len(argv) > 4 else 96
ONLY = int(argv[5]) if len(argv) > 5 else None
ASPECT = 0.62
# whole arm, relaxed -> reaching: degrees towards the camera, fingertips down, palm turned up; hand centre
YAW, DIP, ROLL = (45, 86), (4, 20), (120, 178)
HAND = (0, 6, -7), (7, -16, -3)
SIDE = 42  # the wrist bends sideways so the forearm still enters from the edge of the picture

# ---------------------------------------------------------------- skeleton
FINGERS = {  # MCP position in the hand frame, phalanx lengths, radii at MCP/PIP/DIP/tip
    'index': ((9.0, -2.7, 0.35), (4.9, 3.0, 2.3), (0.98, 0.82, 0.72, 0.56)),
    'middle': ((9.5, -0.6, 0.60), (5.4, 3.4, 2.4), (1.00, 0.84, 0.74, 0.58)),
    'ring': ((9.0, 1.4, 0.40), (5.0, 3.2, 2.4), (0.95, 0.79, 0.70, 0.55)),
    'pinky': ((8.1, 3.2, -0.05), (4.0, 2.4, 2.1), (0.84, 0.68, 0.60, 0.48)),
}
THUMB = ((2.4, -2.3, -0.9), (4.5, 3.4, 2.6), (1.35, 1.08, 0.98, 0.72))
CHAINS = {**FINGERS, 'thumb': THUMB}

# (abduction, MCP, PIP, DIP) in degrees, relaxed -> reaching
POSES = {
    'human': {
        'arm': (22, 34), 'hand': (0, 0),
        'index': ((-2, 48, 60, 34), (-7, 4, 12, 7)),
        'middle': ((0, 54, 64, 36), (-1, 8, 15, 9)),
        'ring': ((2, 58, 66, 36), (4, 12, 18, 10)),
        'pinky': ((5, 60, 64, 34), (11, 16, 20, 11)),
        'thumb': ((0, 8, 24, 26), (0, -8, 6, 8)),
    },
    'robot': {
        'arm': (22, 34), 'hand': (0, 0),
        'index': ((-2, 48, 60, 34), (-6, 4, 14, 9)),
        'middle': ((0, 54, 64, 36), (0, 9, 18, 11)),
        'ring': ((2, 58, 66, 36), (5, 14, 22, 13)),
        'pinky': ((4, 60, 64, 34), (10, 18, 24, 14)),
        'thumb': ((0, 8, 28, 30), (0, -4, 12, 14)),
    },
}


def ry(d):
    return Matrix.Rotation(math.radians(d), 4, 'Y')


def rz(d):
    return Matrix.Rotation(math.radians(d), 4, 'Z')


def thumb_base():
    x = Vector((0.80, -0.36, -0.47)).normalized()
    n = Vector((0.05, -0.80, 0.60))
    z = (n - x * n.dot(x)).normalized()
    y = z.cross(x)
    return Matrix((x, y, z)).transposed().to_4x4()


def pose(t, who=WHICH):
    """Bone matrices in world space: origin at the joint, X along the bone, Z dorsal."""
    p = POSES[who]
    mix = lambda a, b, k: a + (b - a) * k
    m = {'arm': rz(-SIDE * t) @ ry(mix(*p['arm'], t)), 'hand': ry(mix(*p['hand'], t))}
    for i, (name, (base, lens, _)) in enumerate(CHAINS.items()):
        # fingers unfold one after another, index first
        k = min(1, max(0, (t - 0.05 * i) / (1 - 0.05 * 4))) if name != 'thumb' else t
        k = k * k * (3 - 2 * k)
        ab, *fl = (mix(a, b, k) for a, b in zip(*p[name]))
        cur = m['hand'] @ Matrix.Translation(base) @ (thumb_base() if name == 'thumb' else rz(ab))
        for j in range(3):
            cur = cur @ ry(fl[j])
            m[f'{name}{j}'] = cur.copy()
            cur = cur @ Matrix.Translation((lens[j], 0, 0))
    return m


def root(t):
    """Holds the hand out to the viewer: palm up, fingers towards the camera, moving closer."""
    k = t * t * (3 - 2 * t)
    yaw, dip, roll, x, y, z = (a + (b - a) * k for a, b in (YAW, DIP, ROLL, *zip(*HAND)))
    turn = rz(-yaw) @ ry(dip) @ Matrix.Rotation(math.radians(roll), 4, 'X')
    return Matrix.Translation((x, y, z)) @ turn @ Matrix.Translation((-7, 0, 0))


# ---------------------------------------------------------------- scene helpers
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = d.type != 'CPU'
        sc.cycles.device = 'GPU'
    except Exception as e:  # any machine without Metal renders on the CPU
        print('CPU render:', e)
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = WIDTH
    sc.render.resolution_y = round(WIDTH * ASPECT)
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.62, 0.70, 0.85, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.16
    return sc


def look_at(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat('-Z', 'Y').to_euler()


def area(loc, target, size, power, color=(1, 1, 1)):
    d = bpy.data.lights.new('a', 'AREA')
    d.shape = 'DISK'
    d.size, d.energy, d.color = size, power, color
    o = bpy.data.objects.new('a', d)
    bpy.context.collection.objects.link(o)
    o.location = loc
    look_at(o, target)


def camera(center, width):
    c = bpy.data.cameras.new('c')
    c.lens, c.sensor_width, c.clip_end = 50, 36, 1000  # short enough for real foreshortening
    o = bpy.data.objects.new('c', c)
    bpy.context.collection.objects.link(o)
    dist = width * c.lens / c.sensor_width
    el, az = math.radians(11), math.radians(3)
    o.location = Vector(center) + dist * Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el)))
    look_at(o, center)
    bpy.context.scene.camera = o


def principled(name, color, rough=0.4, metal=0.0, **extra):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*color, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    for k, v in extra.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    return m


# ---------------------------------------------------------------- human: smooth signed distance field -> mesh
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * 0.25


def cone(p, a, b, ra, rb):
    a, b = np.asarray(a, 'f4'), np.asarray(b, 'f4')
    ab = b - a
    h = np.clip((p - a) @ ab / (ab @ ab), 0, 1)
    return np.linalg.norm(p - a - h[:, None] * ab, axis=1) - (ra + (rb - ra) * h)


def ell(p, c, r):
    q = (p - np.asarray(c, 'f4')) / np.asarray(r, 'f4')
    n = np.linalg.norm(q, axis=1)
    return (n - 1) * min(r)


def local(p, m):
    mi = np.array(m.inverted(), 'f4')
    return p @ mi[:3, :3].T + mi[:3, 3]


def finger_sdf(p, name, m):
    _, L, R = CHAINS[name]
    d = None
    for j in range(3):
        q = local(p, m[f'{name}{j}'])
        q = q * np.array((1, 1.0, 1.06), 'f4')
        end = L[j] - (R[3] if j == 2 else 0)
        s = cone(q, (0, 0, 0), (end, 0, 0), R[j] * 0.97, R[j + 1] * 0.97)
        # palmar pad of the phalanx, slightly waisted between the joints
        pad = ell(q, (L[j] * 0.52, 0, -R[j + 1] * 0.36), (L[j] * 0.56, R[j + 1] * 0.95, R[j + 1] * 0.86))
        s = smin(s, pad, 0.6)
        if j:  # knuckle
            s = smin(s, ell(q, (0, 0, 0.04), (R[j] * 1.3, R[j] * 0.99, R[j] * 0.97)), 0.5)
        d = s if d is None else smin(d, s, 0.4)
    return d


ARM = [(-62, 4.1, 3.7), (-26, 3.95, 3.4), (-15, 3.35, 2.7), (-7, 2.8, 2.05), (-2, 2.6, 1.72), (2, 2.7, 1.55), (6, 2.4, 1.1)]


def smooth_interp(x, xs, ys):
    return sum(np.interp(x + d, xs, ys) for d in (-3, -1.8, -0.6, 0.6, 1.8, 3)) / 6


def hand_sdf(p, m):
    h = local(p, m['hand'])
    # metacarpals
    palm = None
    for i, (name, (mcp, _, R)) in enumerate(FINGERS.items()):
        s = cone(h, (0.8, -1.5 + i * 0.95, -0.30), (mcp[0] - 0.4, mcp[1], mcp[2] - 0.30), 1.22, 1.12)
        palm = s if palm is None else smin(palm, s, 1.3)
    palm = smin(palm, ell(h, (3.6, 2.5, -0.95), (3.9, 1.6, 1.35)), 1.2)
    palm = smin(palm, ell(h, (7.6, 0.2, -0.65), (1.7, 3.6, 1.05)), 0.9)
    for name, (mcp, _, R) in FINGERS.items():  # knuckles and extensor tendons
        palm = smin(palm, ell(h, (mcp[0] - 0.05, mcp[1], mcp[2] + 0.28), (1.0, 0.72, 0.80)), 0.55)
        palm = smin(palm, cone(h, (2.4, mcp[1] * 0.42, 0.98), (mcp[0] - 0.5, mcp[1], mcp[2] + 0.86), 0.10, 0.15), 0.42)
    # thenar mass and the web between thumb and index
    q = local(p, m['thumb0'])
    palm = smin(palm, ell(q, (2.0, 0.15, -0.30), (3.0, 1.45, 1.40)), 1.3)
    a = np.array(m['hand'] @ Vector((6.6, -2.4, -0.3)))
    b = np.array(m['thumb1'] @ Vector((-0.6, 0.3, 0.0)))
    palm = smin(palm, cone(p, a, b, 0.62, 0.62), 1.7)
    # forearm: elliptical, flattened at the wrist
    f = local(p, m['arm'])
    xs, wy, wz = (np.array(c, 'f4') for c in zip(*ARM))
    hy, hz = smooth_interp(f[:, 0], xs, wy), smooth_interp(f[:, 0], xs, wz)
    rad = np.sqrt((f[:, 1] / hy) ** 2 + (f[:, 2] / hz) ** 2)
    arm = -smin(-(rad - 1) * np.minimum(hy, hz), 2.6 - f[:, 0], 3.0)
    arm = smin(arm, ell(f, (-1.6, 2.1, 0.95), (1.0, 0.75, 0.85)), 0.9)  # ulna head
    body = smin(palm, arm, 1.9)
    fs = {n: finger_sdf(p, n, m) for n in CHAINS}
    four = fs['index']
    for n in ('middle', 'ring', 'pinky'):
        four = smin(four, fs[n], 0.10)
    return smin(smin(body, four, 0.75), fs['thumb'], 0.8), fs, body


def fine_sdf(m, lo, hi, step=0.06, k=5):
    """Dense grid, evaluated only in the coarse cells near the surface."""
    lo = np.array(lo, 'f4')
    n = np.ceil((np.array(hi) - lo) / (step * k)).astype(int)
    grid = lambda org, cnt, s: np.stack(np.meshgrid(*[org[i] + np.arange(cnt[i]) * s for i in range(3)], indexing='ij'), -1)
    centers = grid(lo + step * (k - 1) / 2, n, step * k).astype('f4')
    d = hand_sdf(centers.reshape(-1, 3), m)[0].reshape(n)
    out = np.repeat(np.repeat(np.repeat(d, k, 0), k, 1), k, 2).astype('f4')
    near = np.argwhere(np.abs(d) < step * k * 1.6)
    off = grid(np.zeros(3), (k, k, k), 1).reshape(-1, 3).astype(int)
    for part in np.array_split(near, max(1, len(near) // 4000)):
        idx = (part[:, None, :] * k + off[None]).reshape(-1, 3)
        out[idx[:, 0], idx[:, 1], idx[:, 2]] = hand_sdf((lo + idx * step).astype('f4'), m)[0]
    return out, lo, step


def ss(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def build_human():
    import openvdb
    m = pose(1)
    arr, lo, step = fine_sdf(m, (-38, -10, -10), (22, 24, 32))
    g = openvdb.FloatGrid(1.0)
    g.copyFromArray(arr)
    pts, tris, quads = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    v = (pts * step + lo).astype('f4')
    me = bpy.data.meshes.new('human')
    me.from_pydata(v.tolist(), [], quads[:, ::-1].tolist() + tris[:, ::-1].tolist())
    me.update()
    n = len(me.vertices)
    nor = np.empty(n * 3, 'f4')
    me.vertices.foreach_get('normal', nor)
    nor = nor.reshape(-1, 3)
    _, fs, body = hand_sdf(v, m)
    names = list(CHAINS)
    F = np.stack([fs[c] for c in names], 1)
    own = F.argmin(1)

    disp = np.zeros(n, 'f4')
    red = np.zeros(n, 'f4')
    nail = np.zeros(n, 'f4')
    bones = list(m)
    W = np.zeros((n, len(bones)), 'f4')
    bi = {b: i for i, b in enumerate(bones)}
    # forearm <-> hand
    fx = local(v, m['arm'])[:, 0]
    wh = ss(-2.6, 2.2, fx)
    W[:, bi['arm']], W[:, bi['hand']] = 1 - wh, wh
    wob = np.sin(v[:, 1] * 7 + v[:, 0] * 3) * 0.03
    for c, name in enumerate(names):
        _, L, R = CHAINS[name]
        sel = own == c
        q = [local(v, m[f'{name}{j}']) for j in range(3)]
        spread = 1.15 if name != 'thumb' else 1.6
        near = 1 - ss(0.0, 0.9, F[:, c])  # only skin that belongs to this chain
        a = [ss(-0.75 * R[j] * (spread if j == 0 else 1), 0.75 * R[j] * (spread if j == 0 else 1), q[j][:, 0]) * near for j in range(3)]
        a[1], a[2] = a[1] * sel, a[2] * sel
        a[0] = a[0] * (sel if name != 'thumb' else np.maximum(sel, 1 - ss(0, 1.6, F[:, c])))
        w0 = a[0]
        rest = 1 - w0
        W *= rest[:, None]
        W[:, bi[f'{name}0']] += w0 * (1 - a[1])
        W[:, bi[f'{name}1']] += w0 * a[1] * (1 - a[2])
        W[:, bi[f'{name}2']] += w0 * a[1] * a[2]
        # skin folds over PIP / DIP, creases on the palm side
        for j in (1, 2):
            s, up = q[j][:, 0] + wob, q[j][:, 2] / R[j]
            on = sel * (np.abs(s) < R[j])
            dors = on * ss(0.25, 0.8, up) * (name != 'thumb' or j == 2)
            for off, amp in ((-0.27, 0.6), (-0.10, 1.0), (0.08, 0.9), (0.25, 0.5)):
                disp -= dors * amp * (0.030 if j == 1 else 0.018) * np.exp(-((s - off * R[j] * 1.4) / 0.055) ** 2)
            disp -= on * ss(-0.1, -0.6, up) * (0.035 if name != 'thumb' or j == 2 else 0) * np.exp(-(s / 0.07) ** 2)
            red += on * ss(0.0, 0.8, up) * np.exp(-(s / 0.55) ** 2) * 0.7
        # nail plate
        r = R[3]
        x, y, z = q[2].T
        c0, hl, hw = L[2] - 0.62, (0.62 if name != 'thumb' else 0.78), r * (0.80 if name != 'thumb' else 0.86)
        e = (np.abs((x - c0) / hl) ** 3.2 + np.abs(y / hw) ** 3.2) ** (1 / 3.2)
        top = sel * (z > 0.05)
        nail = np.maximum(nail, top * (1 - ss(0.93, 1.0, e)))
        disp += top * (0.020 * (1 - ss(0.88, 0.98, e)) - 0.040 * np.exp(-((e - 1.04) / 0.07) ** 2) * (x < c0 + hl * 0.7))
        red += sel * ss(L[2] - 1.6, L[2], x) * 0.55
    h = local(v, m['hand'])
    for name, (mcp, _, R) in FINGERS.items():
        red += np.exp(-(((h[:, 0] - mcp[0]) / 0.9) ** 2 + ((h[:, 1] - mcp[1]) / 0.8) ** 2)) * ss(0.4, 1.2, h[:, 2]) * 0.8
    red += ss(0.2, -0.8, nor @ np.array(m['hand'].to_3x3() @ Vector((0, 0, 1)), 'f4')) * wh * 0.45
    v += nor * disp[:, None]
    # the forearm is plain past the elbow: stretch it so its end stays out of frame when it swings
    q = local(v, m['arm'])
    q[:, 0] = np.where(q[:, 0] < -28, -28 + (q[:, 0] + 28) * 7, q[:, 0])
    am = np.array(m['arm'], 'f4')
    v = (q @ am[:3, :3].T + am[:3, 3]).astype('f4')
    W /= np.maximum(W.sum(1, keepdims=True), 1e-6)

    me.vertices.foreach_set('co', v.ravel())
    for nme, val in (('red', np.clip(red, 0, 1)), ('nail', nail)):
        me.attributes.new(nme, 'FLOAT', 'POINT').data.foreach_set('value', val.astype('f4'))
    me.attributes.new('rest', 'FLOAT_VECTOR', 'POINT').data.foreach_set('vector', v.ravel())
    me.shade_smooth()
    ob = bpy.data.objects.new('human', me)
    bpy.context.collection.objects.link(ob)
    me.materials.append(skin())
    print('human verts', n)
    inv = {b: np.array(m[b].inverted(), 'f4') for b in bones}
    v1 = np.c_[v, np.ones(n, 'f4')]

    def apply(t):
        mt = pose(t)
        out = np.zeros((n, 3), 'f4')
        for b in bones:
            M = np.array(root(t) @ mt[b], 'f4') @ inv[b]
            out += W[:, bi[b], None] * (v1 @ M.T)[:, :3]
        me.vertices.foreach_set('co', out.ravel())
        me.update()

    return apply


def skin():
    m = principled('skin', (0.6, 0.36, 0.25), 0.46, Subsurface_Weight=0.35, Subsurface_Scale=0.45)
    nt = m.node_tree
    N, K = nt.nodes, nt.links
    b = N['Principled BSDF']
    b.inputs['Subsurface Radius'].default_value = (1.0, 0.36, 0.20)
    b.inputs['Specular IOR Level'].default_value = 0.42

    def attr(name):
        a = N.new('ShaderNodeAttribute')
        a.attribute_name = name
        return a

    rest, red, nail = attr('rest'), attr('red'), attr('nail')

    def noise(scale, detail=4):
        x = N.new('ShaderNodeTexNoise')
        x.inputs['Scale'].default_value, x.inputs['Detail'].default_value = scale, detail
        K.new(rest.outputs['Vector'], x.inputs['Vector'])
        return x

    def mix(fac, a, bb, blend='MIX'):
        x = N.new('ShaderNodeMix')
        x.data_type, x.blend_type = 'RGBA', blend
        for sock, val in ((x.inputs[0], fac), (x.inputs[6], a), (x.inputs[7], bb)):
            if hasattr(val, 'links'):
                K.new(val, sock)
            else:
                sock.default_value = val
        return x.outputs[2]

    def rng(src, a, bb, c, d):
        x = N.new('ShaderNodeMapRange')
        for i, val in enumerate((a, bb, c, d), 1):
            x.inputs[i].default_value = val
        K.new(src, x.inputs[0])
        return x.outputs[0]

    big, mid = noise(0.35), noise(2.2, 6)
    col = mix(rng(big.outputs[0], 0.35, 0.65, 0, 1), (0.53, 0.300, 0.195, 1), (0.58, 0.340, 0.225, 1))
    col = mix(rng(mid.outputs[0], 0.45, 0.75, 0, 0.22), col, (0.50, 0.22, 0.15, 1))
    col = mix(rng(red.outputs['Fac'], 0, 1, 0, 0.62), col, (0.66, 0.245, 0.175, 1))
    col = mix(rng(nail.outputs['Fac'], 0, 1, 0, 0.85), col, (0.76, 0.47, 0.39, 1))
    K.new(col, b.inputs['Base Color'])
    K.new(rng(nail.outputs['Fac'], 0, 1, 0.47, 0.22), b.inputs['Roughness'])
    vor = N.new('ShaderNodeTexVoronoi')
    vor.inputs['Scale'].default_value = 9
    K.new(rest.outputs['Vector'], vor.inputs['Vector'])
    fine = noise(14, 5)
    add = N.new('ShaderNodeMath')
    add.operation = 'ADD'
    K.new(vor.outputs[0], add.inputs[0])
    K.new(fine.outputs[0], add.inputs[1])
    bump = N.new('ShaderNodeBump')
    bump.inputs['Distance'].default_value = 0.02
    K.new(rng(nail.outputs['Fac'], 0, 1, 0.35, 0.0), bump.inputs['Strength'])
    K.new(add.outputs[0], bump.inputs['Height'])
    K.new(bump.outputs[0], b.inputs['Normal'])
    return m


# ---------------------------------------------------------------- robot: lofted shells and turned joints
def build_robot():
    white = principled('shell', (0.66, 0.68, 0.72), 0.30, Coat_Weight=0.6, Coat_Roughness=0.08)
    grey = principled('shell2', (0.34, 0.36, 0.40), 0.35, 0.6)
    dark = principled('dark', (0.022, 0.024, 0.030), 0.42, 0.5)
    steel = principled('steel', (0.52, 0.54, 0.58), 0.22, 1.0)
    lime = principled('lime', (0.67, 1.0, 0.05), 0.4, Emission_Strength=5.0)
    lime.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (0.67, 1.0, 0.05, 1)
    rig = {}
    for b in pose(1):
        rig[b] = bpy.data.objects.new(b, None)
        bpy.context.collection.objects.link(rig[b])

    def link(bm, bone, mat, bevel=0.06, sub=0):
        me = bpy.data.meshes.new('p')
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.shade_smooth()
        me.materials.append(mat)
        o = bpy.data.objects.new('p', me)
        bpy.context.collection.objects.link(o)
        o.parent = rig[bone]
        if bevel:
            md = o.modifiers.new('b', 'BEVEL')
            md.width, md.segments, md.limit_method, md.angle_limit = bevel, 3, 'ANGLE', math.radians(40)
            md.harden_normals = True
        return o

    def loft(bone, mat, rings, exp=3.0, a0=0.0, a1=360.0, thick=0.0, seg=48, bevel=0.06):
        """rings: (x, y centre, z centre, half width y, half height z); a0..a1 leaves an open panel."""
        bm = bmesh.new()
        full = a1 - a0 >= 360
        cnt = seg if full else seg + 1
        rows = []
        for x, cy, cz, hy, hz in rings:
            row = []
            for i in range(cnt):
                a = math.radians(a0 + (a1 - a0) * i / seg)
                c, s = math.cos(a), math.sin(a)
                k = (abs(c) ** exp + abs(s) ** exp) ** (-1 / exp)
                row.append(bm.verts.new((x, cy + hy * k * c, cz + hz * k * s)))
            rows.append(row)
        for r0, r1 in zip(rows, rows[1:]):
            for i in range(cnt if full else seg):
                j = (i + 1) % cnt
                bm.faces.new((r0[i], r0[j], r1[j], r1[i]))
        if full:
            bm.faces.new(rows[0])
            bm.faces.new(rows[-1])
        o = link(bm, bone, mat, 0 if thick else bevel)
        if thick:
            s = o.modifiers.new('s', 'SOLIDIFY')
            s.thickness, s.offset = thick, -1
            md = o.modifiers.new('b', 'BEVEL')
            md.width, md.segments, md.limit_method, md.angle_limit = 0.04, 2, 'ANGLE', math.radians(50)
        return o

    def cyl(bone, mat, a, b, r, r2=None, seg=40, bevel=0.04):
        a, b = Vector(a), Vector(b)
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r if r2 is None else r2, depth=(b - a).length)
        q = (b - a).to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bm.transform(Matrix.Translation((a + b) / 2) @ q)
        return link(bm, bone, mat, bevel)

    def pivot(bone, r, w, x=0.0, z=0.0):
        """Joint across the flexion axis: dark drum, steel ring, centre bolt facing the camera."""
        cyl(bone, dark, (x, -w, z), (x, w, z), r)
        for s in (-1, 1):
            cyl(bone, steel, (x, s * w, z), (x, s * (w + 0.07), z), r * 0.80, bevel=0.02)
            cyl(bone, dark, (x, s * (w + 0.05), z), (x, s * (w + 0.10), z), r * 0.52, bevel=0.015)
            cyl(bone, steel, (x, s * (w + 0.08), z), (x, s * (w + 0.15), z), r * 0.24, seg=6, bevel=0.01)

    def tube(bone, mat, pts, r):
        c = bpy.data.curves.new('t', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', r, 4
        s = c.splines.new('BEZIER')
        s.bezier_points.add(len(pts) - 1)
        for bp, co in zip(s.bezier_points, pts):
            bp.co = co
            bp.handle_left_type = bp.handle_right_type = 'AUTO'
        o = bpy.data.objects.new('t', c)
        c.materials.append(mat)
        bpy.context.collection.objects.link(o)
        o.parent = rig[bone]

    for name, (_, L, R) in CHAINS.items():
        for j in range(3):
            b, l, r0, r1 = f'{name}{j}', L[j], R[j] * 0.92, R[j + 1] * 0.92
            if name == 'thumb' and j == 0:
                pivot(b, 1.15, 1.0)
                loft(b, white, [(0.9, 0, 0.05, 0.95, 0.95), (1.3, 0, 0.05, 1.22, 1.15), (2.8, 0, 0.05, 1.18, 1.10), (3.5, 0, 0, 0.95, 0.90), (3.7, 0, 0, 0.75, 0.75)])
                loft(b, grey, [(1.75, 0, 0.05, 1.27, 1.20), (1.95, 0, 0.05, 1.27, 1.20)], bevel=0.03)
                cyl(b, dark, (0, 0, 0), (l, 0, 0), 0.6)
                continue
            pivot(b, r0 * 0.88, r0 * 0.62)
            cyl(b, dark, (0, 0, -0.05), (l, 0, -0.05), r1 * 0.55)
            cyl(b, steel, (0.2, 0, -r1 * 0.62), (l * 0.92, 0, -r1 * 0.62), 0.11)
            if j < 2:
                s0, s1 = r0 * 0.78, l - r1 * 0.86
                # dorsal shell, open underneath so the rods stay visible
                loft(b, white, [(s0, 0, 0.03, r0 * 0.78, r0 * 0.84), (s0 + 0.3, 0, 0.05, r0 * 0.96, r0 * 1.0), (s1 - 0.35, 0, 0.05, r1 * 0.98, r1 * 1.0), (s1, 0, 0.03, r1 * 0.80, r1 * 0.84)], 2.6, -38, 218, 0.13)
                loft(b, grey, [(s0 + 0.35, 0, -0.12, r0 * 0.70, r0 * 0.72), (s1 - 0.35, 0, -0.12, r1 * 0.72, r1 * 0.72)], 2.6)
            else:
                e = l
                loft(b, white, [(r0 * 0.75, 0, 0, r0 * 0.80, r0 * 0.82), (r0 * 0.75 + 0.25, 0, 0, r0 * 0.95, r0 * 0.96), (e - 0.75, 0, 0, r1 * 1.0, r1 * 1.0), (e - 0.32, 0, -0.03, r1 * 0.86, r1 * 0.84), (e - 0.10, 0, -0.06, r1 * 0.58, r1 * 0.56), (e, 0, -0.08, r1 * 0.22, r1 * 0.22)], 2.3, bevel=0)
                loft(b, grey, [(e - 1.0, 0, -0.16, r1 * 0.80, r1 * 0.92), (e - 0.45, 0, -0.18, r1 * 0.74, r1 * 0.80), (e - 0.2, 0, -0.16, r1 * 0.5, r1 * 0.55)], 2.3, 200, 340, 0.05)

    # palm: dark chassis, dorsal armour in two plates, side and thumb covers
    loft('hand', dark, [(0.4, 0, 0, 1.9, 0.95), (2.5, 0.1, 0, 2.9, 1.05), (8.2, 0.2, 0.05, 3.7, 0.80), (8.8, 0.2, 0.05, 3.5, 0.65)], 4)
    loft('hand', white, [(1.5, 0, 0.12, 2.3, 1.20), (2.2, 0.05, 0.14, 2.8, 1.45), (4.6, 0.12, 0.18, 3.35, 1.52)], 3.2, -22, 202, 0.2, 64)
    loft('hand', white, [(4.78, 0.12, 0.18, 3.38, 1.52), (7.2, 0.2, 0.26, 3.85, 1.42), (8.1, 0.2, 0.26, 3.80, 1.20)], 3.2, -22, 202, 0.2, 64)
    loft('hand', grey, [(4.3, 0.1, 0.16, 3.2, 1.36), (5.1, 0.14, 0.18, 3.25, 1.38)], 3.2, -22, 202, 0.1, 64)
    loft('hand', white, [(2.2, 0.4, -0.35, 2.2, 0.95), (3.0, 0.5, -0.4, 2.7, 1.15), (6.6, 0.5, -0.35, 3.1, 1.0), (7.3, 0.5, -0.3, 2.9, 0.8)], 3.5, 200, 340, 0.15)
    for i, (name, (mcp, _, R)) in enumerate(FINGERS.items()):
        x, y, z = mcp
        cyl('hand', dark, (x - 1.4, y, z - 0.1), (x, y, z), 0.55)
        for s in (-1, 1):  # clevis holding the finger
            loft('hand', steel, [(x - 1.3, y + s * R[0] * 0.80, z, 0.09, 0.40), (x + 0.1, y + s * R[0] * 0.80, z, 0.09, 0.42), (x + 0.42, y + s * R[0] * 0.80, z, 0.09, 0.24)], 2.4, bevel=0.03)
        loft('hand', grey, [(x - 1.9, y, z + 0.62, 0.45, 0.30), (x - 0.5, y, z + 0.62, 0.42, 0.24)], 3)
    # details on the side that faces the camera
    for x, z in ((2.6, 0.45), (4.2, 0.45), (5.3, 0.45), (7.2, 0.45)):
        w = np.interp(x, (2.2, 4.6, 7.2), (2.72, 3.20, 3.62))
        cyl('hand', steel, (x, -w + 0.1, z), (x, -w - 0.06, z), 0.13, seg=6, bevel=0.01)
    loft('hand', lime, [(5.7, -3.42, 0.42, 0.06, 0.07), (6.7, -3.55, 0.42, 0.06, 0.07)], 3, bevel=0.02)
    cyl('hand', grey, (2.3, -2.2, -0.7), (2.5, -3.1, -1.0), 1.0, 0.85)

    # wrist: big drum with rings
    pivot('hand', 1.65, 1.75)
    cyl('hand', grey, (0, -1.45, 0), (0, 1.45, 0), 1.78)
    cyl('hand', lime, (0, -1.86, 0), (0, -1.90, 0), 0.98, bevel=0)
    cyl('hand', dark, (0, -1.88, 0), (0, -1.95, 0), 0.86, bevel=0.01)
    cyl('hand', steel, (0, -1.92, 0), (0, -2.02, 0), 0.42, seg=6, bevel=0.02)

    # forearm: chassis, upper and lower armour with a dark gap showing pistons and cables
    loft('arm', dark, [(-110, 0, 0, 2.6, 2.2), (-6, 0, 0, 2.2, 1.6), (-1.6, 0, 0, 1.4, 1.0)], 3.5)
    up = [(-110, 0, 0.55, 4.0, 3.3), (-22, 0, 0.55, 3.9, 3.1), (-9, 0, 0.45, 3.2, 2.35), (-3.4, 0, 0.35, 2.6, 1.75), (-2.3, 0, 0.3, 2.3, 1.4)]
    loft('arm', white, up, 2.8, 8, 172, 0.22, 64)
    loft('arm', white, [(-110, 0, -0.6, 3.9, 3.2), (-22, 0, -0.6, 3.7, 3.0), (-13.2, 0, -0.5, 3.2, 2.45)], 2.8, 186, 354, 0.22, 64)
    loft('arm', white, [(-12.9, 0, -0.5, 3.18, 2.43), (-7.5, 0, -0.45, 2.75, 1.95), (-5.2, 0, -0.4, 2.3, 1.5)], 2.8, 186, 354, 0.22, 64)
    loft('arm', grey, [(-15.6, 0, 0.5, 3.66, 2.78), (-14.8, 0, 0.5, 3.62, 2.74)], 2.8, 6, 174, 0.12, 64)
    for y in (-2.55, 2.55):
        cyl('arm', steel, (-13, y * 1.12, -0.02), (-3.5, y * 0.72, -0.02), 0.20)
        cyl('arm', grey, (-22, y * 1.30, -0.02), (-11, y * 1.08, -0.02), 0.38)
    for k, mat in enumerate((dark, grey, dark)):
        z = -0.55 - 0.32 * k
        tube('arm', mat, [(-7.5, -1.9, z), (-4.2, -2.0 + 0.15 * k, z - 0.35), (-1.6, -1.5, z - 0.25), (0.9, -1.2, -0.75)], 0.13)
    for x in (-5, -11, -18.5, -25):
        i = np.interp(x, [r[0] for r in up], [r[3] for r in up])
        cyl('arm', steel, (x, -i + 0.15, 0.98), (x, -i - 0.05, 0.98), 0.17, seg=6, bevel=0.015)
    loft('arm', lime, [(-21.5, -3.88, 1.25, 0.05, 0.08), (-17, -3.68, 1.2, 0.05, 0.08)], 3, bevel=0.02)

    def apply(t):
        for b, mt in pose(t).items():
            rig[b].matrix_world = root(t) @ mt

    return apply


# ---------------------------------------------------------------- render
sc = reset()
apply = build_human() if WHICH == 'human' else build_robot()
camera((-1.8, 0, -4.5), 50)
C = (4, 0, 0)
area((-6, -45, 48), C, 22, 21000, (1.0, 0.95, 0.88))
area((40, -30, 12), C, 20, 3500, (0.86, 0.92, 1.0))
area((5, 40, 34), C, 24, 34000, (0.80, 0.88, 1.0))
area((0, -20, -45), C, 30, 2200, (0.75, 0.85, 1.0))
for f in range(FRAMES):
    if ONLY is not None and f != ONLY:
        continue
    apply(f / max(1, FRAMES - 1))
    sc.render.filepath = f'{OUT}/{WHICH}-{f:02d}.png'
    bpy.ops.render.render(write_still=True)
