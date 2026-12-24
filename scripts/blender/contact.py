"""Models and renders the Contact scene: the robot hand and the envelope, nothing imported.

  blender -b --factory-startup -P scripts/blender/contact.py -- PART OUT_DIR [width] [samples] [only_frames, e.g. 3,4]

PART: hand   20 frames, fist -> open palm with the fingers towards the viewer
      spin   88 frames, the closed envelope turning once around its vertical axis (SPIN)
      flap   10 frames, the flap swinging open (frame 0 = spin frame 0)
      pocket  1 frame, only the front pocket: it covers the lower part of the letter (the form)
Units are centimetres. The hand is modelled along +X, back of the hand +Z, thumb side -Y.
scripts/contact-sprites.mjs mirrors the hand and packs everything into public/contact/*.webp.
"""
import math
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

argv = sys.argv[sys.argv.index('--') + 1:]
PART, OUT = argv[0], argv[1]
# degrees: every 5, but every 1 around edge-on, where the outline changes fastest (same list in handReach.ts)
SPIN = [a for a in range(360) if a % 5 == 0 or abs(a % 180 - 90) < 5]
FRAMES = {'hand': 20, 'spin': len(SPIN), 'flap': 10, 'pocket': 1}[PART]
WIDTH = int(argv[2]) if len(argv) > 2 else 1000
SAMPLES = int(argv[3]) if len(argv) > 3 else 96
ONLY = {int(f) for f in argv[4].split(',')} if len(argv) > 4 else None
# hand: the 640x520 stage of the page. envelope: 28x30 cm around the 24x16 cm envelope, see .env-cell in contact.css
ASPECT = 520 / 640 if PART == 'hand' else 30 / 28

# ---------------------------------------------------------------- skeleton
FINGERS = {  # MCP position in the hand frame, phalanx lengths, radii at MCP/PIP/DIP/tip
    'index': ((8.6, -3.5, 0.2), (5.0, 3.3, 2.7), (1.36, 1.22, 1.12, 0.92)),
    'middle': ((9.1, -0.9, 0.3), (5.5, 3.6, 2.8), (1.40, 1.26, 1.14, 0.94)),
    'ring': ((8.8, 1.7, 0.25), (5.1, 3.4, 2.7), (1.34, 1.20, 1.10, 0.90)),
    'pinky': ((7.6, 4.1, 0.1), (4.4, 2.8, 2.4), (1.20, 1.06, 0.98, 0.80)),
}
THUMB = ((2.6, -3.2, -0.6), (5.2, 4.4, 3.6), (1.55, 1.30, 1.16, 0.88))
CHAINS = {**FINGERS, 'thumb': THUMB}

# (abduction, MCP, PIP, DIP) in degrees, fist -> open palm
POSE = {
    'index': ((-2, 58, 84, 46), (-12, -26, 12, 10)),
    'middle': ((0, 62, 86, 48), (-1, -29, 14, 11)),
    'ring': ((2, 64, 86, 48), (9, -26, 15, 12)),
    'pinky': ((5, 66, 82, 46), (36, -17, 15, 13)),
    'thumb': ((0, 10, 38, 44), (0, -8, 0, 2)),
}
# fingertips down, wrist bend, hand centre
DIP, WRIST = (6, 16), (84, 92)
HAND = (0.3, 2, -7.2), (0.3, 0, -5.6)
WIDE = Matrix.Diagonal((1, 1.18, 1.1, 1))  # broader palm and forearm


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


def pose(t):
    """Bone matrices in world space: origin at the joint, X along the bone, Z dorsal."""
    k = t * t * (3 - 2 * t)
    mix = lambda a, b, k: a + (b - a) * k
    dip, wrist, x, y, z = (mix(a, b, k) for a, b in (DIP, WRIST, *zip(*HAND)))
    # palm up, fingers towards the camera, forearm straight up from below
    root = Matrix.Translation((x, y, z)) @ rz(-90) @ ry(dip) @ Matrix.Rotation(math.pi, 4, 'X') @ Matrix.Translation((-5, 0, 0))
    m = {'hand': root, 'arm': root @ ry(wrist)}
    for i, (name, (base, lens, _)) in enumerate(CHAINS.items()):
        # fingers unfold one after another, index first
        f = min(1, max(0, (t - 0.05 * i) / (1 - 0.05 * 4))) if name != 'thumb' else t
        f = f * f * (3 - 2 * f)
        ab, *fl = (mix(a, b, f) for a, b in zip(*POSE[name]))
        cur = root @ Matrix.Translation(base) @ (thumb_base() if name == 'thumb' else rz(ab))
        for j in range(3):
            cur = cur @ ry(fl[j])
            m[f'{name}{j}'] = cur.copy()
            cur = cur @ Matrix.Translation((lens[j], 0, 0))
    return m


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


def camera(center, width, lens, el, shift_y=0.0):
    c = bpy.data.cameras.new('c')
    c.lens, c.sensor_width, c.sensor_fit, c.clip_end, c.shift_y = lens, 36, 'HORIZONTAL', 1000, shift_y
    o = bpy.data.objects.new('c', c)
    bpy.context.collection.objects.link(o)
    dist = width * lens / 36
    el = math.radians(el)
    o.location = Vector(center) + dist * Vector((0, -math.cos(el), math.sin(el)))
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


def glow(strength=1.6):
    m = principled('lime', (0.45, 0.80, 0.02), 0.4, Emission_Strength=strength)
    m.node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (0.52, 1.0, 0.02, 1)
    return m


# ---------------------------------------------------------------- robot: lofted shells and turned joints
def build_robot():
    white = principled('shell', (0.66, 0.68, 0.72), 0.30, Coat_Weight=0.6, Coat_Roughness=0.08)
    grey = principled('shell2', (0.34, 0.36, 0.40), 0.35, 0.6)
    dark = principled('dark', (0.022, 0.024, 0.030), 0.42, 0.5)
    steel = principled('steel', (0.52, 0.54, 0.58), 0.22, 1.0)
    lime = glow()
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
            for y in (-0.42, 0.42):  # tendon cables across the joint, palm side
                tube(b, dark, [(-r0 * 1.1, y * r0, -r0 * 0.55), (0, y * r0, -r0 * 0.98), (r0 * 1.1, y * r0, -r0 * 0.6)], 0.07)
            cyl(b, dark, (0, 0, -0.05), (l, 0, -0.05), r1 * 0.55)
            cyl(b, steel, (0.2, 0, -r1 * 0.62), (l * 0.92, 0, -r1 * 0.62), 0.11)
            if j < 2:
                s0, s1 = r0 * 0.78, l - r1 * 0.86
                # dorsal shell, open underneath so the rods stay visible
                loft(b, white, [(s0, 0, 0.03, r0 * 0.78, r0 * 0.84), (s0 + 0.3, 0, 0.05, r0 * 0.96, r0 * 1.0), (s1 - 0.35, 0, 0.05, r1 * 0.98, r1 * 1.0), (s1, 0, 0.03, r1 * 0.80, r1 * 0.84)], 2.6, -38, 218, 0.13)
                m0 = (s0 + s1) / 2
                rm = (r0 + r1) / 2
                loft(b, dark, [(m0 - 0.05, 0, 0.05, rm * 1.0, rm * 1.03), (m0 + 0.05, 0, 0.05, rm * 1.0, rm * 1.03)], 2.6, -36, 216, 0.05)  # seam
                loft(b, grey, [(s0 + 0.5, 0, rm * 1.0, rm * 0.34, 0.09), (m0 - 0.25, 0, rm * 1.0, rm * 0.30, 0.09)], 4, bevel=0.03)  # inlay
                for y in (-1, 1):
                    cyl(b, steel, (m0 + 0.35, y * rm * 0.90, 0.1), (m0 + 0.35, y * rm * 1.04, 0.1), 0.12, seg=6, bevel=0.01)
                # palm side: soft pad with ribs
                loft(b, dark, [(s0 + 0.5, 0, -rm * 0.62, rm * 0.52, rm * 0.36), (s1 - 0.4, 0, -rm * 0.62, rm * 0.48, rm * 0.34)], 3, bevel=0.1)
                for q in range(3):
                    x = s0 + 0.9 + q * (s1 - s0 - 1.7) / 2
                    loft(b, grey, [(x - 0.09, 0, -rm * 0.64, rm * 0.55, rm * 0.40), (x + 0.09, 0, -rm * 0.64, rm * 0.55, rm * 0.40)], 3, bevel=0.03)
                loft(b, grey, [(s0 + 0.35, 0, -0.12, r0 * 0.70, r0 * 0.72), (s1 - 0.35, 0, -0.12, r1 * 0.72, r1 * 0.72)], 2.6)
            else:
                e = l
                loft(b, white, [(r0 * 0.75, 0, 0, r0 * 0.80, r0 * 0.82), (r0 * 0.75 + 0.25, 0, 0, r0 * 0.95, r0 * 0.96), (e - 0.75, 0, 0, r1 * 1.0, r1 * 1.0), (e - 0.32, 0, -0.03, r1 * 0.86, r1 * 0.84), (e - 0.10, 0, -0.06, r1 * 0.58, r1 * 0.56), (e, 0, -0.08, r1 * 0.22, r1 * 0.22)], 2.3, bevel=0)
                loft(b, grey, [(e - 1.0, 0, -0.16, r1 * 0.80, r1 * 0.92), (e - 0.45, 0, -0.18, r1 * 0.74, r1 * 0.80), (e - 0.2, 0, -0.16, r1 * 0.5, r1 * 0.55)], 2.3, 200, 340, 0.05)
                for q in range(4):  # grip ribs
                    x = r0 * 0.75 + 0.45 + q * 0.32
                    loft(b, dark, [(x - 0.05, 0, -0.03, r1 * 0.98, r1 * 1.05), (x + 0.05, 0, -0.03, r1 * 0.98, r1 * 1.05)], 2.3, 215, 325, 0.05)
                loft(b, lime, [(e - 0.66, 0, -0.005, r1 * 1.0, r1 * 1.0), (e - 0.59, 0, -0.008, r1 * 0.985, r1 * 0.985)], 2.3, bevel=0)  # sensor ring

    # palm: dark chassis, dorsal armour in two plates, side and thumb covers
    loft('hand', dark, [(0.4, 0, 0, 1.9, 0.95), (2.5, 0.1, 0, 2.9, 1.05), (8.2, 0.2, 0.05, 3.7, 0.80), (8.8, 0.2, 0.05, 3.5, 0.65)], 4)
    loft('hand', white, [(1.5, 0, 0.12, 2.3, 1.20), (2.2, 0.05, 0.14, 2.8, 1.45), (4.6, 0.12, 0.18, 3.35, 1.52)], 3.2, -22, 202, 0.2, 64)
    loft('hand', white, [(4.78, 0.12, 0.18, 3.38, 1.52), (7.2, 0.2, 0.26, 3.85, 1.42), (8.1, 0.2, 0.26, 3.80, 1.20)], 3.2, -22, 202, 0.2, 64)
    loft('hand', grey, [(4.3, 0.1, 0.16, 3.2, 1.36), (5.1, 0.14, 0.18, 3.25, 1.38)], 3.2, -22, 202, 0.1, 64)
    # palm side: three pads around a glowing core
    loft('hand', white, [(5.9, 0.2, -0.30, 3.2, 1.10), (6.4, 0.2, -0.32, 3.5, 1.22), (7.4, 0.2, -0.30, 3.5, 1.15), (7.8, 0.2, -0.26, 3.2, 0.95)], 4, 200, 340, 0.18, 64)
    loft('hand', white, [(1.3, 1.9, -0.30, 1.2, 0.95), (2.0, 2.0, -0.35, 1.5, 1.20), (4.7, 2.2, -0.35, 1.5, 1.22), (5.5, 2.3, -0.30, 1.2, 1.0)], 3.2, 195, 345, 0.18)
    loft('hand', white, [(1.2, -1.6, -0.30, 1.0, 0.95), (1.9, -1.8, -0.35, 1.3, 1.20), (4.2, -2.1, -0.35, 1.3, 1.18), (5.3, -2.3, -0.30, 1.0, 0.95)], 3.2, 195, 345, 0.18)
    cyl('hand', grey, (4.0, 0.1, -0.7), (4.0, 0.1, -1.36), 1.25, 1.15)
    cyl('hand', dark, (4.0, 0.1, -1.30), (4.0, 0.1, -1.42), 0.98)
    cyl('hand', lime, (4.0, 0.1, -1.36), (4.0, 0.1, -1.46), 0.72, bevel=0.03)
    cyl('hand', dark, (4.0, 0.1, -1.40), (4.0, 0.1, -1.50), 0.52, bevel=0.02)
    cyl('hand', lime, (4.0, 0.1, -1.44), (4.0, 0.1, -1.54), 0.20, bevel=0.02)
    for q in range(8):
        a = math.radians(q * 45 + 22)
        c = Vector((4.0 + 1.08 * math.cos(a), 0.1 + 1.08 * math.sin(a), 0))
        cyl('hand', steel, c + Vector((0, 0, -1.2)), c + Vector((0, 0, -1.42)), 0.09, seg=6, bevel=0.01)
    for y in (-2.6, -0.95, 0.75, 2.5):  # vents in the pad under the fingers
        for q in range(3):
            loft('hand', dark, [(6.45 + q * 0.32, y, -1.50, 0.42, 0.05), (6.57 + q * 0.32, y, -1.50, 0.42, 0.05)], 6, bevel=0.01)
    for x, y in ((2.1, 2.9), (4.7, 3.2), (2.1, -2.4), (4.3, -2.9)):
        cyl('hand', steel, (x, y, -1.2), (x, y, -1.52), 0.14, seg=6, bevel=0.01)
    for k, y in enumerate((-0.55, 0.0, 0.55)):  # tendons from the wrist into the core
        tube('hand', (grey, dark, grey)[k], [(-0.3, y, -1.5), (1.2, y * 1.1, -1.25), (3.0, y, -1.15)], 0.15)
    for i, (name, (mcp, _, R)) in enumerate(FINGERS.items()):
        x, y, z = mcp
        cyl('hand', dark, (x - 1.4, y, z - 0.1), (x, y, z), 0.55)
        for s in (-1, 1):  # clevis holding the finger
            loft('hand', steel, [(x - 1.3, y + s * R[0] * 0.58, z, 0.09, 0.40), (x + 0.1, y + s * R[0] * 0.58, z, 0.09, 0.42), (x + 0.42, y + s * R[0] * 0.58, z, 0.09, 0.24)], 2.4, bevel=0.03)
        loft('hand', grey, [(x - 1.9, y, z + 0.62, 0.45, 0.30), (x - 0.5, y, z + 0.62, 0.42, 0.24)], 3)
    # details on the side that faces the camera
    for x, z in ((2.6, 0.45), (4.2, 0.45), (5.3, 0.45), (7.2, 0.45)):
        w = 2.7 + (x - 2.2) * 0.18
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
    def at(x):
        for (x0, *a), (x1, *b) in zip(up, up[1:]):
            if x0 <= x <= x1:
                return (x, *(p + (q - p) * (x - x0) / (x1 - x0) for p, q in zip(a, b)))

    cuts = (-2.3, -6.3, -11.5, -18.0, -26.0, -110)
    for hi, lo in zip(cuts, cuts[1:]):
        hi -= 0.0 if hi == -2.3 else 0.14
        inner = [r for r in up if lo < r[0] < hi]
        loft('arm', white, [at(lo), *inner, at(hi)], 2.8, 8, 172, 0.22, 64)
    top = lambda x: at(x)[2] + at(x)[4]
    for q in range(16):  # the dashed line of the old drawing, now a light strip
        x = -7.3 - q * 1.0
        if all(abs(x - c) > 0.45 for c in cuts):
            loft('arm', lime, [(x - 0.28, 0, top(x) - 0.02, 0.09, 0.06), (x + 0.28, 0, top(x) - 0.02, 0.09, 0.06)], 4, bevel=0.02)
    cyl('arm', dark, (-5.2, 0, top(-5.2) - 0.1), (-5.2, 0, top(-5.2) + 0.07), 0.55, bevel=0.03)
    cyl('arm', lime, (-5.2, 0, top(-5.2)), (-5.2, 0, top(-5.2) + 0.12), 0.27, bevel=0.03)
    for side in (-1, 1):
        for q in range(5):
            x = -8.0 - q * 0.45
            loft('arm', dark, [(x - 0.11, side * 1.65, top(x) - 0.10, 0.62, 0.10), (x + 0.11, side * 1.65, top(x) - 0.10, 0.62, 0.10)], 6, bevel=0.02)
        for x in (-3.6, -6.9, -10.9, -12.4, -17.3, -18.9):
            cyl('arm', steel, (x, side * at(x)[3] * 0.62, top(x) - 0.45), (x, side * at(x)[3] * 0.62, top(x) + 0.0), 0.15, seg=6, bevel=0.01)
        loft('arm', grey, [(-17.2, side * 1.7, top(-17) - 0.12, 0.7, 0.14), (-12.6, side * 1.5, top(-13) - 0.12, 0.62, 0.14)], 5, bevel=0.04)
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
        i = 1.75 + min(1.5, (-x - 3.4) * 0.107)
        cyl('arm', steel, (x, -i + 0.15, 0.98), (x, -i - 0.05, 0.98), 0.17, seg=6, bevel=0.015)
    loft('arm', lime, [(-21.5, -3.88, 1.25, 0.05, 0.08), (-17, -3.68, 1.2, 0.05, 0.08)], 3, bevel=0.02)

    def apply(t):
        for b, mt in pose(t).items():
            rig[b].matrix_world = mt @ WIDE if b in ('hand', 'arm') else mt

    return apply


# ---------------------------------------------------------------- envelope: 24 x 16 x 1 cm, front towards -Y
def build_envelope():
    card = principled('card', (0.020, 0.026, 0.045), 0.34, 0.25, Coat_Weight=0.5, Coat_Roughness=0.12)
    fold = principled('fold', (0.034, 0.043, 0.072), 0.30, 0.25, Coat_Weight=0.5, Coat_Roughness=0.12)
    lining = principled('lining', (0.008, 0.010, 0.016), 0.55)
    steel = principled('steel', (0.52, 0.54, 0.58), 0.22, 1.0)
    dark = principled('dark', (0.012, 0.014, 0.018), 0.35, 0.4)
    lime, soft = glow(2.2), principled('crease', (0.22, 0.24, 0.28), 0.35, 0.8)
    body = bpy.data.objects.new('body', None)
    hinge = bpy.data.objects.new('hinge', None)  # top edge, just in front of the pocket
    pocket = []
    for o in (body, hinge):
        bpy.context.collection.objects.link(o)
    hinge.parent = body
    hinge.location = (0, -0.42, 7.85)

    def add(o, mat, parent):
        o.data.materials.append(mat)
        bpy.context.collection.objects.link(o)
        o.parent = parent
        return o

    def plate(pts, y, thick, mat, parent=body, bevel=0.07):
        """Flat outline (x, z), extruded from y towards the back."""
        bm = bmesh.new()
        f = bm.faces.new([bm.verts.new((x, y, z)) for x, z in pts])
        ext = bmesh.ops.extrude_face_region(bm, geom=[f])['geom']
        bmesh.ops.translate(bm, vec=(0, thick, 0), verts=[v for v in ext if isinstance(v, bmesh.types.BMVert)])
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        me = bpy.data.meshes.new('plate')
        bm.to_mesh(me)
        bm.free()
        me.shade_smooth()
        o = add(bpy.data.objects.new('plate', me), mat, parent)
        md = o.modifiers.new('b', 'BEVEL')
        md.width, md.segments, md.limit_method, md.angle_limit, md.harden_normals = bevel, 3, 'ANGLE', math.radians(40), True
        return o

    def wire(pts, r, mat, parent=body, cyclic=False):
        c = bpy.data.curves.new('w', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', r, 4
        sp = c.splines.new('POLY')
        sp.points.add(len(pts) - 1)
        for q, co in zip(sp.points, pts):
            q.co = (*co, 1)
        sp.use_cyclic_u = cyclic
        return add(bpy.data.objects.new('w', c), mat, parent)

    def disc(x, z, y, r, h, mat, parent=body, seg=48):
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=r, depth=h)
        bm.transform(Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        me = bpy.data.meshes.new('disc')
        bm.to_mesh(me)
        bm.free()
        o = add(bpy.data.objects.new('disc', me), mat, parent)
        md = o.modifiers.new('b', 'BEVEL')
        md.width, md.segments, md.limit_method = 0.03, 2, 'ANGLE'
        return o

    def arc(cx, cz, r, a0, a1, n=12):
        return [(cx + r * math.cos(math.radians(a0 + (a1 - a0) * i / n)), cz + r * math.sin(math.radians(a0 + (a1 - a0) * i / n))) for i in range(n + 1)]

    W, H, R = 11.85, 7.85, 1.5
    outline = arc(W - R, H - R, R, 0, 90) + arc(-W + R, H - R, R, 90, 180) + arc(-W + R, -H + R, R, 180, 270) + arc(W - R, -H + R, R, 270, 360)
    # back panel, dark lining towards the viewer, glowing edge all round
    plate(outline, 0.16, 0.30, card)
    plate([(x * 0.975, z * 0.965) for x, z in outline], 0.10, 0.10, lining)
    wire([(x, 0.30, z) for x, z in outline], 0.10, lime, cyclic=True)
    # back face: folded seams, stamp frame, bolts
    for a, b in (((-W + 0.5, H - 0.7), (0, -0.4)), ((W - 0.5, H - 0.7), (0, -0.4)), ((-W + 0.6, -H + 0.7), (-2.6, 1.7)), ((W - 0.6, -H + 0.7), (2.6, 1.7))):
        wire([(a[0], 0.47, a[1]), (b[0], 0.47, b[1])], 0.05, soft)
    disc(0, -0.4, 0.50, 0.75, 0.12, dark)
    disc(0, -0.4, 0.55, 0.30, 0.12, lime)
    for x in (-1, 1):
        for z in (-1, 1):
            disc(x * (W - 1.1), z * (H - 1.1), 0.48, 0.20, 0.10, steel, seg=6)

    # front pocket: two side panels under a bottom panel, V opening
    n = len(pocket)
    v = [(-W, 2.6), *[(-1.4 + 2.8 * i / 8, -3.2 - 0.46 * math.sin(math.pi * i / 8)) for i in range(9)], (W, 2.6)]
    low = arc(W - R, -H + R, R, 0, -90) + arc(-W + R, -H + R, R, -90, -180)
    pocket.append(plate(v + low, -0.18, 0.24, card))
    pocket.append(plate([(-10.7, -7.55), (-3.3, -2.75), *[(-1.3 + 2.6 * i / 6, -1.95 - 0.35 * math.sin(math.pi * i / 6) - 1.55) for i in range(7)], (3.3, -2.75), (10.7, -7.55)], -0.30, 0.14, fold))
    edge = [(x, -0.20, z) for x, z in v]
    pocket.append(wire(edge, 0.075, soft))
    pocket.append(wire([(x, -0.06, z) for x, z in [(W, 2.6)] + low + [(-W, 2.6)]], 0.10, lime))
    for s in (-1, 1):
        pocket.append(wire([(s * 10.7, -0.33, -7.5), (s * 3.3, -0.33, -2.75)], 0.045, soft))
        pocket.append(wire([(s * 11.1, -0.22, -5.4), (s * 11.1, -0.22, -6.9), (s * 10.1, -0.22, -6.95 )], 0.05, lime))
        for x, z in ((10.6, 1.0), (10.6, -3.8)):
            pocket.append(disc(s * x, z, -0.22, 0.20, 0.12, steel, seg=6))
        for q in range(4):  # small vents
            pocket.append(wire([(s * (8.9 - q * 0.42), -0.20, -1.6 - q * 0.02), (s * (8.4 - q * 0.42), -0.20, -2.6 - q * 0.02)], 0.05, dark))
    for q in range(7):  # serial ticks
        pocket.append(wire([(-1.5 + q * 0.5, -0.33, -6.9), (-1.5 + q * 0.5, -0.33, -6.9 + (0.55 if q % 3 == 0 else 0.3))], 0.035, soft))

    # flap, drawn from its hinge downwards; the raised seal closes it
    tip = [(-0.9 + 1.8 * i / 8, -8.15 - 0.42 * math.sin(math.pi * i / 8)) for i in range(9)]
    tri = [(-W + 0.35, -0.02), *tip, (W - 0.35, -0.02)]
    plate(tri, -0.10, 0.20, fold, hinge)
    wire([(x, -0.06, z) for x, z in tri], 0.12, lime, hinge)
    wire([(x * 0.90, -0.12, z * 0.88 - 0.25) for x, z in tri], 0.04, soft, hinge)
    disc(0, -8.0, -0.18, 1.15, 0.30, dark, hinge)
    disc(0, -8.0, -0.24, 0.92, 0.30, steel, hinge)
    disc(0, -8.0, -0.28, 0.74, 0.30, dark, hinge)
    disc(0, -8.0, -0.33, 0.34, 0.30, lime, hinge)
    for s in (-1, 1):  # hinge knuckles
        for x in (3.5, 9.4):
            wire([(s * x - 0.8, -0.02, 0.0), (s * x + 0.8, -0.02, 0.0)], 0.17, steel, hinge)

    def apply(f):
        if PART == 'spin':
            body.rotation_euler.z = math.radians(SPIN[f])  # same way round as CSS rotateY
        elif PART == 'flap':
            k = f / (FRAMES - 1)
            hinge.rotation_euler.x = -math.pi * k * k * (3 - 2 * k)
        else:
            for o in bpy.data.objects:
                o.hide_render = o.type in ('MESH', 'CURVE') and o not in pocket

    return apply


# ---------------------------------------------------------------- render
sc = reset()
if PART == 'hand':
    build = build_robot()
    apply = lambda f: build(f / (FRAMES - 1))
    camera((0, 0, -5.5), 38, 60, 16)
    lamp = bpy.data.lights.new('p', 'POINT')  # the envelope lights the palm it floats over
    lamp.color, lamp.shadow_soft_size = (0.62, 1.0, 0.10), 3
    ob = bpy.data.objects.new('p', lamp)
    bpy.context.collection.objects.link(ob)
    ob.location = (0, -2, 4)
    lamp.energy = 1300
    lights = (((-26, -40, 44), 22, 19000, (1.0, 0.95, 0.88)), ((40, -26, 14), 20, 6000, (0.80, 0.88, 1.0)),
              ((5, 40, 34), 24, 30000, (0.80, 0.88, 1.0)), ((0, -30, -40), 30, 2500, (0.75, 0.85, 1.0)))
else:
    apply = build_envelope()
    # 28 x 30 cm in the envelope's plane, 10 up from the bottom edge: room for the open flap
    camera((0, 0, 0), 28, 90, 0, shift_y=5 / 28)
    lights = (((-26, -34, 30), 20, 26000, (1.0, 0.95, 0.88)), ((34, -24, 8), 18, 12000, (0.80, 0.88, 1.0)),
              ((0, 36, 26), 24, 24000, (0.80, 0.88, 1.0)), ((0, -30, -34), 26, 6000, (0.75, 0.85, 1.0)))
for loc, size, power, color in lights:
    area(loc, (0, 0, 0), size, power, color)
for f in range(FRAMES):
    if ONLY is not None and f not in ONLY:
        continue
    apply(f)
    sc.render.filepath = f'{OUT}/{PART}-{f:02d}.png'
    bpy.ops.render.render(write_still=True)
