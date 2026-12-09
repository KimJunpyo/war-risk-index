# 시안용 저폴리 모델 도우미 (Blender 좌표: Z 위, 앞 = -Y)
import bpy, bmesh, math
from mathutils import Vector, Matrix, Euler

TAU = 2 * math.pi


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def mat(name, h, rough=0.8, metal=0.0, trans=0.0, double=False):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    c = srgb(h)
    b.inputs["Base Color"].default_value = (*c, 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if "Transmission Weight" in b.inputs:
        b.inputs["Transmission Weight"].default_value = trans
    m.diffuse_color = (*c, 1)
    m.use_backface_culling = not double
    return m


class Part:
    def __init__(s):
        s.bm = bmesh.new()
        s.mats = []

    def _fin(s, before, m, loc, rot, smooth):
        new = [f for f in s.bm.faces if f not in before]
        vs = {v for f in new for v in f.verts}
        T = Matrix.Translation(loc) @ Euler([math.radians(a) for a in rot], "XYZ").to_matrix().to_4x4()
        for v in vs:
            v.co = T @ v.co
        if m not in s.mats:
            s.mats.append(m)
        for f in new:
            f.material_index = s.mats.index(m)
            f.smooth = smooth
        return new

    def box(s, m, size, loc=(0, 0, 0), rot=(0, 0, 0), bev=0.0, seg=2):
        before = set(s.bm.faces)
        g = bmesh.ops.create_cube(s.bm, size=1.0)
        for v in g["verts"]:
            v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
        if bev > 0:
            es = list({e for v in g["verts"] for e in v.link_edges})
            bmesh.ops.bevel(s.bm, geom=es, offset=bev, segments=seg, affect="EDGES", profile=0.5, clamp_overlap=True)
        return s._fin(before, m, loc, rot, bev > 0)

    def cyl(s, m, r, h, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, r2=None, cap=True):
        # 기준점은 아래 면 중앙
        before = set(s.bm.faces)
        bmesh.ops.create_cone(s.bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r,
                              radius2=r if r2 is None else r2, depth=h, matrix=Matrix.Translation((0, 0, h / 2)))
        return s._fin(before, m, loc, rot, True)

    def sphere(s, m, r, loc=(0, 0, 0), scale=(1, 1, 1), u=16, v=10):
        before = set(s.bm.faces)
        g = bmesh.ops.create_uvsphere(s.bm, u_segments=u, v_segments=v, radius=r)
        for vt in g["verts"]:
            vt.co = Vector((vt.co.x * scale[0], vt.co.y * scale[1], vt.co.z * scale[2]))
        return s._fin(before, m, loc, (0, 0, 0), True)

    def lathe(s, m, prof, loc=(0, 0, 0), rot=(0, 0, 0), seg=16):
        # prof: [(반지름, 높이)...] 아래→위. 끝점 반지름 0이면 뚜껑 면
        before = set(s.bm.faces)
        pts = list(prof)
        capb, capt = pts[0][0] == 0, pts[-1][0] == 0
        if capb: pts = pts[1:]
        if capt: pts = pts[:-1]
        rings = [[s.bm.verts.new((r * math.cos(TAU * i / seg), r * math.sin(TAU * i / seg), z)) for i in range(seg)] for r, z in pts]
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                s.bm.faces.new((a[i], a[j], b[j], b[i]))
        if capb: s.bm.faces.new(list(reversed(rings[0])))
        if capt: s.bm.faces.new(rings[-1])
        return s._fin(before, m, loc, rot, True)

    def torus(s, m, R, r, loc=(0, 0, 0), rot=(0, 0, 0), seg=16, rseg=6, arc=TAU):
        before = set(s.bm.faces)
        closed = abs(arc - TAU) < 1e-6
        n = seg if closed else seg + 1
        rings = []
        for i in range(n):
            a = arc * i / seg
            rings.append([s.bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b)))
                          for b in (TAU * j / rseg for j in range(rseg))])
        for i in range(seg):
            i2 = (i + 1) % n
            for j in range(rseg):
                j2 = (j + 1) % rseg
                s.bm.faces.new((rings[i][j], rings[i2][j], rings[i2][j2], rings[i][j2]))
        if not closed:
            s.bm.faces.new(list(reversed(rings[0])))
            s.bm.faces.new(rings[-1])
        return s._fin(before, m, loc, rot, True)

    def to_obj(s, name, coll, loc=(0, 0, 0)):
        old = bpy.data.objects.get(name)
        if old: bpy.data.objects.remove(old, do_unlink=True)
        me = bpy.data.meshes.new(name)
        s.bm.to_mesh(me)
        s.bm.free()
        for m in s.mats:
            me.materials.append(m)
        me.set_sharp_from_angle(angle=math.radians(50))
        o = bpy.data.objects.new(name, me)
        o.location = loc
        coll.objects.link(o)
        return o


def kit_scene():
    sc = bpy.data.scenes.get("kit") or bpy.data.scenes.new("kit")
    if bpy.context.window:  # 배경 실행(blender -b)에는 창이 없다
        bpy.context.window.scene = sc
    return sc


def coll(sc, name):
    c = bpy.data.collections.get(name)
    if c is None:
        c = bpy.data.collections.new(name)
    if c.name not in sc.collection.children:
        sc.collection.children.link(c)
    for o in list(c.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    return c


# 공통 재질
OLIVE = mat("olive", "4A5745", 0.88)
OLIVE_D = mat("olive_d", "3A4537", 0.9)
WEB = mat("webbing", "2A3128", 0.95)
ORANGE = mat("reflect_orange", "E8590C", 0.35)
BLACK = mat("buckle", "1D1F1E", 0.5)
NAVY = mat("navy", "1B3A6B", 0.6)
STEEL = mat("steel", "B8C0C8", 0.35, 0.8)
WHITE = mat("white", "EEF0EE", 0.6)
PAPER = mat("paper", "F1ECE0", 0.9)
WATER = mat("water", "BCD6EE", 0.08, 0.0, 0.6)
GREEN = mat("green", "1E7A46", 0.6)
RUBBER = mat("rubber", "33393D", 0.75)
GLASS = mat("lens", "1C2A33", 0.1)
DARKGREY = mat("dark_grey", "4A5057", 0.55)
GRILLE = mat("grille", "2C3034", 0.7)
