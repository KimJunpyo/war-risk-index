# GLB마다 같은 평면에 겹친 면(z-fighting) 찾기. 재질이 다른 면끼리, 같은 방향을 보고, 같은 평면이며 넓이가 겹치는 것만 센다
# 전역: GLBS(경로 목록). 결과는 print
import bpy, bmesh
from mathutils import Vector

EPS = 2e-4      # 같은 평면으로 볼 거리(m)
MIN_OV = 1e-5   # 이보다 작은 겹침 넓이(m²)는 무시(모서리만 닿는 것)


def faces_of(objs):
    out = []
    for o in objs:
        if o.type != "MESH":
            continue
        bm = bmesh.new(); bm.from_mesh(o.data); bm.transform(o.matrix_world)
        for f in bm.faces:
            n = f.normal
            ax = max(range(3), key=lambda i: abs(n[i]))
            if abs(n[ax]) < 0.999:
                continue  # 축에 나란한 면만(이 모델들은 겹침이 생기는 면이 다 축 방향)
            vs = [v.co.copy() for v in f.verts]
            o1, o2 = [i for i in range(3) if i != ax]
            m = o.material_slots[f.material_index].material if o.material_slots else None
            out.append((ax, 1 if n[ax] > 0 else -1, sum(v[ax] for v in vs) / len(vs),
                        min(v[o1] for v in vs), max(v[o1] for v in vs), min(v[o2] for v in vs), max(v[o2] for v in vs),
                        o.name, m.name if m else "-"))
        bm.free()
    return out


def scan(path):
    sc = bpy.data.scenes.get("zscan") or bpy.data.scenes.new("zscan")
    win = bpy.context.window; prev = win.scene; win.scene = sc
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    objs = [o for o in bpy.data.objects if o not in before]
    bpy.context.view_layer.update()
    fs = faces_of(objs)
    hits = {}
    fs.sort(key=lambda f: (f[0], f[1], f[2]))
    for i, a in enumerate(fs):
        for b in fs[i + 1:]:
            if b[0] != a[0] or b[1] != a[1] or b[2] - a[2] > EPS:
                break
            if a[8] == b[8]:
                continue
            ov = max(0, min(a[4], b[4]) - max(a[3], b[3])) * max(0, min(a[6], b[6]) - max(a[5], b[5]))
            if ov > MIN_OV:
                k = (a[7], a[8], b[7], b[8], "xyz"[a[0]] + ("+" if a[1] > 0 else "-"), round(a[2], 4))
                hits[k] = hits.get(k, 0) + ov
    for o in objs:
        bpy.data.objects.remove(o, do_unlink=True)
    win.scene = prev
    return hits


for p in GLBS:
    h = scan(p)
    print(p.split("\\")[-1], "겹침", len(h))
    for k, v in sorted(h.items(), key=lambda kv: -kv[1])[:8]:
        print("   ", k, "넓이 %.5f" % v)
