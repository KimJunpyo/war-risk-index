# kit_scenes.py의 장면을 하나씩 같은 카메라·조명으로 WebP 렌더링
import os; exec(open(os.path.join(os.path.dirname(__file__), "kit_scenes.py"), encoding="utf-8").read())
import os
for key, build in SCENES.items():
    c = coll(sc, key)
    build(c)
lc = bpy.context.view_layer.layer_collection.children
# 카메라: 정사영, 앞-오른쪽 위에서(아이소메트릭에 가깝게)
cam = bpy.data.objects.get("kit_cam") or bpy.data.objects.new("kit_cam", bpy.data.cameras.new("kit_cam"))
if cam.name not in sc.collection.objects: sc.collection.objects.link(cam)
cam.data.type = "ORTHO"; cam.data.ortho_scale = 3.7
d = Vector((1.0, -1.15, 0.95)).normalized()
target = Vector((0, 0, 0.45))
cam.location = target + d * 10
cam.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
sc.camera = cam
sun = bpy.data.objects.get("kit_render_sun") or bpy.data.objects.new("kit_render_sun", bpy.data.lights.new("kit_render_sun", "SUN"))
if sun.name not in sc.collection.objects: sc.collection.objects.link(sun)
sun.data.energy = 2.2; sun.data.angle = math.radians(8)
sun.rotation_euler = (math.radians(42), 0, math.radians(35))
if sc.world is None: sc.world = bpy.data.worlds.new("kit_render_world")
sc.world.use_nodes = True
bg = next(n for n in sc.world.node_tree.nodes if n.type == "BACKGROUND")
bg.inputs[0].default_value = (0.85, 0.87, 0.9, 1); bg.inputs[1].default_value = 0.55
r = sc.render
try: r.engine = "BLENDER_EEVEE"
except TypeError as e: print(e)
r.resolution_x = r.resolution_y = SIZE; r.resolution_percentage = 100
r.film_transparent = True
r.image_settings.file_format = "WEBP"; r.image_settings.color_mode = "RGBA"; r.image_settings.quality = QUALITY
sc.view_settings.view_transform = "Standard"
sizes = {}
for key in SCENES:
    for c in lc: c.exclude = c.name != key
    # 경보 그림은 작게 보이므로 더 당겨 찍고, 대피소 입구는 판 전체를 보인다
    cam.data.ortho_scale = 3.7 if key == "shelter_entrance" else 2.9
    cam.location = (target + Vector((0, 0, 0.1)) if key != "shelter_entrance" else target) + d * 10
    r.filepath = os.path.join(OUT, key + ".webp")
    bpy.ops.render.render(write_still=True)
    sizes[key] = os.path.getsize(r.filepath)
for c in lc: c.exclude = False
print(sizes)
