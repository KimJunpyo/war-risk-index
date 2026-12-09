# 경보 5장 + 대피소 입구 1장: 같은 바닥 판·카메라·조명으로 정지 그림을 만든다(미터 단위)
import os; exec(open(os.path.join(os.path.dirname(__file__), "kit_lib.py"), encoding="utf-8").read())  # 같은 폴더의 도우미
sc = bpy.data.scenes.get("kit_render") or bpy.data.scenes.new("kit_render"); bpy.context.window.scene = sc
TILE = 2.4
FLOOR = mat("tile_floor", "D9DDE1", 0.9)
FLOOR_SIDE = mat("tile_side", "B8BEC4", 0.9)
CONCRETE = mat("concrete", "A9AFB4", 0.95)
CONCRETE_D = mat("concrete_dark", "8A9096", 0.95)
BODY = mat("figure", "7D858C", 0.8)
BODY2 = mat("figure_olive", "6B7461", 0.8)
WOOD = mat("cabinet", "8A7356", 0.8)
SCREEN = mat("screen", "1B3A6B", 0.3)
TOWEL = mat("towel", "BCD6EE", 0.95)
DOOR = mat("blast_door", "6E777F", 0.45, 0.6)
RED = mat("aid_red", "A33A33", 0.6)
SIGN_W = mat("sign_white", "F4F5F6", 0.5)
# TV 화면은 켜진 느낌만 살짝(발광)
_s = next(n for n in SCREEN.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
_s.inputs["Emission Color"].default_value = (*srgb("2F6FB0"), 1)
_s.inputs["Emission Strength"].default_value = 0.6


def limb(p, m, a, b, r, seg=8):
    a, b = Vector(a), Vector(b)
    d = b - a
    e = d.to_track_quat("Z", "Y").to_euler()
    p.cyl(m, r, d.length, tuple(a), rot=tuple(math.degrees(x) for x in e), seg=seg)
    p.sphere(m, r, tuple(b), u=8, v=6)


# 얼굴 없는 사람: 관절 좌표(앞=-Y)로 자세를 정한다
STAND = dict(hip=(0, 0, 0.88), neck=(0, 0, 1.45), head=(0, 0, 1.6),
             l_hand=(-0.2, 0, 0.86), r_hand=(0.2, 0, 0.86), l_foot=(-0.1, 0, 0.05), r_foot=(0.1, 0, 0.05))


def figure(name, coll, loc, rotz=0.0, m=BODY, **pose):
    j = dict(STAND); j.update(pose)
    p = Part()
    hip, neck = Vector(j["hip"]), Vector(j["neck"])
    limb(p, m, hip, neck, 0.15, seg=10)                       # 몸통
    p.sphere(m, 0.15, tuple(hip), u=10, v=6)
    p.sphere(m, 0.11, j["head"], scale=(1, 1, 1.12), u=12, v=8)  # 머리(얼굴 없음)
    for s in ("l", "r"):
        sx = -1 if s == "l" else 1
        sh = neck + Vector((sx * 0.19, 0, -0.06))
        el = Vector(j.get(s + "_elbow", tuple(sh + (Vector(j[s + "_hand"]) - sh) * 0.5 + Vector((sx * 0.03, 0.02, 0)))))
        limb(p, m, sh, el, 0.05); limb(p, m, el, j[s + "_hand"], 0.045)
        hp = hip + Vector((sx * 0.09, 0, 0))
        kn = Vector(j.get(s + "_knee", tuple(hp + (Vector(j[s + "_foot"]) - hp) * 0.5)))
        limb(p, m, hp, kn, 0.07); limb(p, m, kn, j[s + "_foot"], 0.06)
    o = p.to_obj(name, coll, loc=loc)
    o.rotation_euler.z = math.radians(rotz)
    return o


def tile(p, hole=None):
    # 바닥 판(두께 0.12). hole=(x0, x1, y0, y1)이면 그 자리를 비운다
    T = 0.12
    if not hole:
        p.box(FLOOR, (TILE, TILE, T), (0, 0, -T / 2)); return
    x0, x1, y0, y1 = hole
    h = TILE / 2
    for (a, b, c, d) in [(-h, x0, -h, h), (x1, h, -h, h), (x0, x1, -h, y0), (x0, x1, y1, h)]:
        if b - a > 1e-3 and d - c > 1e-3:
            p.box(FLOOR, (b - a, d - c, T), ((a + b) / 2, (c + d) / 2, -T / 2))


def stairs(p, x0, x1, y0, y1, depth, n):
    # y0(위)에서 y1 쪽으로 내려가는 계단 + 양옆 벽
    run, rise = (y1 - y0) / n, depth / n
    for k in range(n):
        top = -rise * (k + 1)
        p.box(CONCRETE, (x1 - x0, run, depth + top + 0.12), ((x0 + x1) / 2, y0 + run * (k + 0.5), (top - depth - 0.12) / 2))
    for x in (x0 - 0.06, x1 + 0.06):
        p.box(CONCRETE_D, (0.12, y1 - y0 + 0.12, depth + 0.12), (x, (y0 + y1) / 2 + 0.06, -(depth + 0.12) / 2))
    p.box(CONCRETE_D, (x1 - x0 + 0.24, 0.12, depth + 0.12), ((x0 + x1) / 2, y1 + 0.06, -(depth + 0.12) / 2))


SCENES = {}


def scene(key):
    def deco(f):
        SCENES[key] = f
        return f
    return deco


@scene("alert_warning")      # 경계경보: 라디오·TV 켜기
def _(C):
    p = Part(); tile(p)
    p.box(WOOD, (1.3, 0.42, 0.5), (0.1, 0.75, 0.25), bev=0.02)
    p.box(GRILLE, (1.0, 0.06, 0.6), (0.1, 0.78, 0.82), bev=0.015)
    p.box(SCREEN, (0.92, 0.01, 0.52), (0.1, 0.746, 0.82))
    p.box(ORANGE, (0.92, 0.012, 0.07), (0.1, 0.745, 0.6))        # 자막 띠
    p.box(DARKGREY, (0.34, 0.14, 0.22), (-0.42, 0.68, 0.61), bev=0.02)  # 라디오
    p.box(GRILLE, (0.15, 0.01, 0.12), (-0.48, 0.61, 0.61))
    p.cyl(STEEL, 0.006, 0.4, (-0.3, 0.7, 0.72), rot=(0, 25, 0), seg=5)
    p.to_obj("set_warning", C)
    figure("fig_warning", C, (-0.2, -0.15, 0), rotz=0, r_hand=(-0.12, 0.62, 0.95), r_elbow=(0.12, 0.3, 1.15))


@scene("alert_air")          # 공습경보: 지하로 내려가는 계단
def _(C):
    p = Part(); tile(p, (-0.5, 0.5, -0.8, 1.05)); stairs(p, -0.5, 0.5, -0.8, 1.05, 1.0, 8)
    for x in (-0.56, 0.56):
        limb(p, STEEL, (x, -1.0, 0.0), (x, -1.0, 0.85), 0.018)
        limb(p, STEEL, (x, -1.0, 0.85), (x, 0.9, 0.85), 0.018)
        limb(p, STEEL, (x, 0.9, 0.85), (x, 0.9, 0.0), 0.018)
    p.to_obj("set_air", C)
    # 셋째 단쯤에서 내려가는 사람(뒷모습). 계단 위 높이 = -0.125*3
    figure("fig_air", C, (0.05, 0.1, -0.375), rotz=180, l_foot=(-0.1, 0.12, -0.07), r_foot=(0.1, -0.12, 0.08),
           r_knee=(0.1, -0.12, 0.5), l_hand=(-0.24, 0.1, 0.9), r_hand=(0.24, -0.1, 0.9))


@scene("alert_cbr")          # 화생방경보: 방독면·젖은 수건으로 코와 입 가리기
def _(C):
    p = Part(); tile(p)
    p.box(WOOD, (0.7, 0.5, 0.05), (0.55, 0.45, 0.72))
    for x in (0.25, 0.85):
        for y in (0.25, 0.65):
            p.box(WOOD, (0.04, 0.04, 0.7), (x, y, 0.35))
    p.sphere(RUBBER, 0.13, (0.55, 0.45, 0.86), scale=(1, 0.75, 1.13), u=12, v=8)    # 방독면
    for sx in (-1, 1):
        p.cyl(GLASS, 0.05, 0.02, (0.55 + sx * 0.055, 0.37, 0.9), rot=(90, 0, 0), seg=12)
    p.cyl(OLIVE_D, 0.06, 0.07, (0.55, 0.37, 0.8), rot=(90, 0, 0), seg=12)
    p.box(TOWEL, (0.2, 0.05, 0.17), (-0.3, -0.24, 1.47), bev=0.02)                  # 코와 입에 댄 젖은 수건
    p.to_obj("set_cbr", C)
    figure("fig_cbr", C, (-0.3, -0.1, 0), rotz=0, r_hand=(0.05, -0.17, 1.42), r_elbow=(0.2, -0.2, 1.12),
           l_hand=(-0.12, -0.17, 1.4), l_elbow=(-0.24, -0.2, 1.1))


@scene("alert_nuclear")      # 핵경보: 바깥과 차단된 지하 대피소(두꺼운 벽·방폭문)
def _(C):
    p = Part(); tile(p)
    p.box(CONCRETE, (TILE, 0.3, 2.0), (0, 1.05, 1.0))          # 뒷벽
    p.box(CONCRETE, (0.3, TILE - 0.3, 2.0), (-1.05, -0.15, 1.0))  # 왼벽
    p.box(CONCRETE_D, (TILE, 0.32, 0.35), (0, 1.05, 2.05))     # 천장 보
    # 뒷벽의 문틀과 반쯤 닫힌 방폭문(경첩은 오른쪽)
    p.box(GRILLE, (1.06, 0.34, 0.06), (0.25, 1.05, 1.86))
    for x in (-0.28, 0.78):
        p.box(GRILLE, (0.06, 0.34, 1.86), (x, 1.05, 0.93))
    hinge = Vector((0.75, 0.88, 0))
    ang = math.radians(-60)
    door = Part()
    door.box(DOOR, (1.0, 0.22, 1.8), (-0.5, -0.11, 0.9), bev=0.02)
    door.torus(STEEL, 0.13, 0.02, (-0.6, 0.0, 1.0), rot=(90, 0, 0), seg=14, rseg=5)
    for k in range(3):
        door.box(STEEL, (0.08, 0.03, 0.05), (-0.95, -0.17, 0.4 + k * 0.5))
    d = door.to_obj("door_nuclear", C, loc=tuple(hinge)); d.rotation_euler.z = ang
    p.box(ORANGE, (0.5, 0.02, 0.08), (-0.6, 0.89, 1.7))         # 대피소 안쪽 표지 띠(글자 없음)
    p.to_obj("set_nuclear", C)
    figure("fig_nuclear", C, (0.1, 0.05, 0), rotz=200, r_hand=(0.3, 0.3, 1.05), r_elbow=(0.28, 0.1, 1.15))


@scene("alert_clear")        # 경보해제: 다친 사람 구조 돕기
def _(C):
    p = Part(); tile(p)
    p.box(WHITE, (0.42, 0.28, 0.2), (0.6, -0.35, 0.1), bev=0.02)    # 구급함
    p.box(RED, (0.14, 0.01, 0.04), (0.6, -0.491, 0.11)); p.box(RED, (0.04, 0.01, 0.14), (0.6, -0.491, 0.11))
    p.cyl(WHITE, 0.055, 0.1, (-0.08, 0.1, 0.4), rot=(0, 90, 0), seg=10)  # 팔에 감은 붕대
    p.to_obj("set_clear", C)
    # 앉은 사람(다친 사람): 다리는 앞으로
    figure("fig_injured", C, (-0.35, 0.2, 0), rotz=-20, m=BODY2, hip=(0, 0, 0.16), neck=(0, 0.08, 0.72), head=(0, 0.1, 0.87),
           l_foot=(-0.12, -0.75, 0.06), r_foot=(0.12, -0.7, 0.06), l_knee=(-0.12, -0.38, 0.22), r_knee=(0.12, -0.35, 0.3),
           l_hand=(-0.3, 0.1, 0.12), r_hand=(0.28, -0.05, 0.4), r_elbow=(0.3, 0.05, 0.42))
    # 무릎 꿇고 돕는 사람
    figure("fig_helper", C, (0.35, 0.05, 0), rotz=60, hip=(0, 0, 0.6), neck=(0, -0.12, 1.12), head=(0, -0.16, 1.26),
           l_knee=(-0.1, -0.3, 0.07), l_foot=(-0.1, 0.12, 0.05), r_knee=(0.12, -0.28, 0.55), r_foot=(0.12, -0.3, 0.05),
           l_hand=(-0.15, -0.55, 0.72), r_hand=(0.05, -0.55, 0.6))


@scene("shelter_entrance")   # 저장 전 빈 화면: 지하 대피소 입구(표지판·계단)
def _(C):
    p = Part(); tile(p, (-0.45, 0.45, -0.7, 0.75)); stairs(p, -0.45, 0.45, -0.7, 0.75, 1.0, 7)
    # 입구 옆벽·지붕(지하철 입구 같은 덮개)
    for x in (-0.53, 0.53):
        p.box(CONCRETE, (0.16, 1.5, 0.45), (x, 0.05, 0.225))
    p.box(CONCRETE, (1.22, 0.16, 0.45), (0, 0.83, 0.225))
    # 표지판: 남색 판 + 흰 계단 그림 + 주황 아래 화살표(글자 없음)
    limb(p, STEEL, (-0.85, -0.75, 0), (-0.85, -0.75, 1.35), 0.025)
    p.box(NAVY, (0.5, 0.03, 0.5), (-0.85, -0.78, 1.45), bev=0.01, seg=1)
    for k in range(4):
        p.box(SIGN_W, (0.075 * (k + 1), 0.01, 0.06), (-0.85 - 0.15 + 0.0375 * (k + 1), -0.796, 1.29 + 0.07 * k))
    p.box(ORANGE, (0.05, 0.01, 0.14), (-0.71, -0.796, 1.58))
    p.to_obj("set_shelter", C)
