# 가방·선반 모델(bag.glb·shelf.glb, Draco)과 정지 이미지(bag_full.webp·shelf_full.webp)를 한 번에 만든다
# 실행: blender -b --factory-startup --python tools/kit-models/kit_build.py [-- <내보낼 폴더>]
# 폴더를 주지 않으면 frontend/public/models/ 에 쓴다(기존 파일을 덮어씀)
import os, sys
import bpy, math
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
DEFAULT_OUT = os.path.join(HERE, "..", "..", "frontend", "public", "models")
OUT = os.path.abspath(sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv[:-1] else DEFAULT_OUT)
os.makedirs(OUT, exist_ok=True)

# 배경 실행에서는 창에 붙은 지금 장면만 평가된다(새 장면을 쓰면 내보내기에서 Blender가 죽는다). 지금 장면을 비워 "kit"로 쓴다
for o in list(bpy.context.scene.objects):
    bpy.data.objects.remove(o, do_unlink=True)
bpy.context.scene.name = "kit"
for name in ("kit_bag.py", "kit_shelf.py"):
    exec(open(os.path.join(HERE, name), encoding="utf-8").read())
sc = kit_scene()
vl = sc.view_layers[0]


def export(coll_name, file):
    objs = set(bpy.data.collections[coll_name].objects)
    for o in sc.objects:
        o.select_set(o in objs)
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, file), export_format="GLB", use_selection=True,
                              export_draco_mesh_compression_enable=True)


export("bag", "bag.glb")
export("shelf", "shelf.glb")

# ── 정지 이미지: 시안 3D 무대(three.js)와 같은 시야각·보는 방향·조명. 투명 바탕 + 바닥 그림자 ──
STILL_W, STILL_H = 960, 720   # 긴 변 960px 이하
FOV_Y = 34                    # 시안 PerspectiveCamera(34)
LID_OPEN = -1.95              # 시안에서 물건을 넣을 때 뚜껑 각도(rad)
QUALITY = 80
# 장면 이름: (보는 점, 카메라 방향, 화면에 다 들어오게 잡는 반지름). 시안 값(three.js Y 위)을 Blender(Z 위)로 옮김
STILLS = {
    "bag": ((0, 0, 1.5), (2.4, -4.6, 6.4), 2.6),  # 뚜껑을 연 만큼 시안(0.8, 2.0)보다 위로·넓게
    "shelf": ((0.45, 0, 1.4), (3.75, -7.4, 2.2), 2.5),
}

bpy.data.objects["bag_lid"].rotation_euler.x = LID_OPEN
G = coll(sc, "still_ground")
ground = bpy.data.objects.new("still_ground", bpy.data.meshes.new("still_ground"))
ground.data.from_pydata([(-7, -7, 0), (7, -7, 0), (7, 7, 0), (-7, 7, 0)], [], [(0, 1, 2, 3)])
ground.is_shadow_catcher = True
G.objects.link(ground)

cam = bpy.data.objects.new("still_cam", bpy.data.cameras.new("still_cam"))
G.objects.link(cam)
cam.data.sensor_fit = "VERTICAL"
cam.data.angle_y = math.radians(FOV_Y)
sc.camera = cam
sun = bpy.data.objects.new("still_sun", bpy.data.lights.new("still_sun", "SUN"))
G.objects.link(sun)
sun.data.energy = 2.6
sun.data.angle = math.radians(4)
sun.rotation_euler = Vector((4, -6, 9)).to_track_quat("Z", "Y").to_euler()  # 시안 DirectionalLight(4, 9, 6)
sc.world = sc.world or bpy.data.worlds.new("still_world")
sc.world.use_nodes = True
bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (1, 1, 1, 1)
bg.inputs[1].default_value = 1.0

r = sc.render
r.engine = "CYCLES"  # 그림자 받이(shadow catcher)는 Cycles 기능
sc.cycles.samples = 128
r.resolution_x, r.resolution_y, r.resolution_percentage = STILL_W, STILL_H, 100
r.film_transparent = True
r.image_settings.file_format = "WEBP"
r.image_settings.color_mode = "RGBA"
r.image_settings.quality = QUALITY
sc.view_settings.view_transform = "Standard"

vfov = math.radians(FOV_Y)
hfov = 2 * math.atan(math.tan(vfov / 2) * STILL_W / STILL_H)
for key, (target, d, radius) in STILLS.items():
    for c in vl.layer_collection.children:
        c.exclude = c.name not in (key, "still_ground")
    # 시안 fit(): 보는 방향은 두고, 반지름이 화면에 다 들어오는 거리로
    d = Vector(d).normalized()
    cam.location = Vector(target) + d * (radius / math.sin(min(vfov, hfov) / 2))
    cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    r.filepath = os.path.join(OUT, key + "_full.webp")
    bpy.ops.render.render(write_still=True)
    print(key, os.path.getsize(r.filepath))
