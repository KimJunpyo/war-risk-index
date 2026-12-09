# 가방: bag_body, bag_lid(원점=뒤쪽 위 경첩), item_bag_0..6(원점=바닥 중앙, 가방 안 제자리)
import os; exec(open(os.path.join(os.path.dirname(__file__), "kit_lib.py"), encoding="utf-8").read())  # 같은 폴더의 도우미
sc = kit_scene()
C = coll(sc, "bag")
W, D, H, T = 2.2, 1.3, 1.6, 0.09
FLOOR = 0.55  # 아래에 짐이 이미 찬 높이. 물건은 이 위에 놓여 위에서 보인다
BAND = 0.24  # 바닥 보강 띠 높이

# ── 몸통: 윗면 없는 상자 → 칼집 → 모서리 둥글게 → 천 가방처럼 살짝 부풀림 → 안쪽으로 두께 ──
def bulge(x, y, z):
    # 가운데가 불룩한 천 가방 모양. 붙는 부품 위치도 이 함수로 맞춘다
    barrel = 1 + 0.035 * math.sin(math.pi * min(z, H) / H * 0.85)
    fx = barrel * (1 + 0.04 * max(0.0, 1 - (y / (D / 2)) ** 2))
    fy = barrel * (1 + 0.06 * max(0.0, 1 - (x / (W / 2)) ** 2))
    return Vector((x * fx, y * fy, z))

p = Part()
bm = p.bm
g = bmesh.ops.create_cube(bm, size=1.0)
for v in g["verts"]:
    v.co = Vector((v.co.x * W, v.co.y * D, v.co.z * H + H / 2))
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z > 0.9], context="FACES")
corner = [e for e in bm.edges if (abs(e.verts[0].co.x) > W / 2 - 1e-4 and abs(e.verts[1].co.x) > W / 2 - 1e-4 and
                                  abs(e.verts[0].co.y) > D / 2 - 1e-4 and abs(e.verts[1].co.y) > D / 2 - 1e-4)
          or (e.verts[0].co.z < 1e-4 and e.verts[1].co.z < 1e-4)]
bmesh.ops.bevel(bm, geom=corner, offset=0.3, segments=3, affect="EDGES", profile=0.5, clamp_overlap=True)
for co, no in [((0, 0, BAND), (0, 0, 1)), ((0, 0, 0.8), (0, 0, 1)), ((0, 0, 1.4), (0, 0, 1)),
               ((-0.45, 0, 0), (1, 0, 0)), ((0.45, 0, 0), (1, 0, 0)), ((0, 0, 0), (0, 1, 0))]:
    bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=co, plane_no=no)
for v in bm.verts:
    v.co = bulge(*v.co)
bmesh.ops.solidify(bm, geom=bm.faces[:], thickness=T)
p.mats = [OLIVE, OLIVE_D]
for f in bm.faces:
    f.smooth = True
    f.material_index = 1 if f.calc_center_median().z < BAND - 1e-3 else 0
FY = lambda x, z: bulge(x, -D / 2, z).y   # 앞면 y
SX = lambda z: bulge(W / 2, 0, z).x       # 옆면 x

# 앞 주머니 + 덮개 + 몰리 띠
p.box(OLIVE_D, (1.5, 0.34, 0.8), (0, FY(0, 0.55) - 0.12, 0.55), bev=0.14, seg=3)
p.box(OLIVE, (1.56, 0.38, 0.13), (0, FY(0, 0.93) - 0.13, 0.93), bev=0.06, seg=3)
for z in (0.34, 0.53, 0.72):
    p.box(WEB, (1.2, 0.02, 0.045), (0, FY(0, z) - 0.29, z))
# 옆 주머니 + 압축 끈
for sx in (-1, 1):
    p.box(OLIVE_D, (0.26, 0.75, 0.85), (sx * (SX(0.6) + 0.08), 0, 0.6), bev=0.11, seg=3)
    p.box(WEB, (0.02, 0.7, 0.05), (sx * (SX(0.82) + 0.215), 0, 0.82))
    p.box(WEB, (0.02, 0.08, 0.5), (sx * (SX(1.3) + 0.005), 0, 1.3))
    p.box(BLACK, (0.03, 0.1, 0.07), (sx * (SX(1.15) + 0.015), 0, 1.15))
# 뚜껑 끈이 걸리는 아래쪽 끈과 버클 받이
for sx in (-1, 1):
    p.box(WEB, (0.1, 0.015, 0.4), (sx * 0.55, FY(0.55, 1.2) - 0.012, 1.2))
# 등판 + 어깨끈 + 손잡이
p.box(OLIVE_D, (1.7, 0.1, 1.3), (0, -FY(0, 0.85) + 0.03, 0.85), bev=0.05)
for sx in (-1, 1):
    p.box(OLIVE_D, (0.22, 0.08, 1.0), (sx * 0.48, -FY(0, 1.0) + 0.12, 1.02), rot=(-6, 0, sx * -4), bev=0.035)
    p.box(WEB, (0.06, 0.03, 0.7), (sx * 0.62, -FY(0, 0.4) + 0.1, 0.42), rot=(4, 0, sx * -14))
p.torus(WEB, 0.12, 0.022, (0, -FY(0, 1.45) + 0.1, 1.46), rot=(90, 0, 0), seg=10, rseg=5, arc=math.pi)
# 안쪽 짐 윗면(살짝 둥근 천)
p.box(OLIVE_D, (2 * SX(FLOOR) - 2 * T - 0.14, -2 * FY(0, FLOOR) - 2 * T - 0.14, FLOOR - T), (0, 0, T + (FLOOR - T) / 2 - 0.002), bev=0.18, seg=2)
p.to_obj("bag_body", C)

# ── 뚜껑: 원점 = 뒤쪽 위 모서리(경첩) ──
p = Part()
LD = -2 * FY(0, H) + 0.08
p.box(OLIVE, (2 * SX(H) + 0.1, LD, 0.28), (0, -LD / 2, 0.14), bev=0.12, seg=3)
p.box(ORANGE, (0.56, 0.02, 0.07), (0, -LD - 0.004, 0.14))  # 앞쪽 주황 반사 표지
for sx in (-1, 1):
    p.box(WEB, (0.1, LD - 0.1, 0.015), (sx * 0.55, -LD / 2, 0.282))
    p.box(WEB, (0.1, 0.015, 0.5), (sx * 0.55, -LD - 0.01, 0.02))
    p.box(BLACK, (0.14, 0.03, 0.08), (sx * 0.55, -LD - 0.02, -0.2), bev=0.01, seg=1)
p.to_obj("bag_lid", C, loc=(0, -FY(0, H), H))

# ── 물건 7개 (시안 그림 타일 순서) ──
SLOT = [(-0.62, 0.25), (0.1, 0.32), (0.65, 0.2), (-0.35, -0.3), (0.1, -0.36), (0.62, -0.3), (-0.05, 0.02)]
CAN_LABEL = mat("can_label", "7A3B32", 0.6)
AMBER = mat("amber", "9C5A1C", 0.35)
CLOTH = [mat("cloth_navy", "2B3A55", 0.95), mat("cloth_grey", "9AA0A6", 0.95), mat("cloth_khaki", "6B6A4F", 0.95)]


def item(i, build):
    p = Part()
    build(p)
    p.to_obj(f"item_bag_{i}", C, loc=(SLOT[i][0], SLOT[i][1], FLOOR))


def i0(p):  # 물(페트병)과 비상식량(통조림)
    p.lathe(WATER, [(0, 0), (0.12, 0), (0.14, 0.03), (0.14, 0.62), (0.12, 0.72), (0.065, 0.84), (0.065, 0.9), (0, 0.9)], (-0.12, 0, 0))
    p.cyl(NAVY, 0.07, 0.08, (-0.12, 0, 0.9), seg=12)
    p.cyl(WHITE, 0.143, 0.22, (-0.12, 0, 0.25), cap=False)
    p.cyl(STEEL, 0.15, 0.34, (0.22, 0.1, 0), seg=16)
    p.cyl(CAN_LABEL, 0.153, 0.24, (0.22, 0.1, 0.05), cap=False)


def i1(p):  # 약통 + 약 상자
    p.cyl(AMBER, 0.13, 0.4, (-0.1, 0, 0))
    p.cyl(WHITE, 0.14, 0.1, (-0.1, 0, 0.4))
    p.cyl(WHITE, 0.132, 0.16, (-0.1, 0, 0.12), cap=False)
    p.box(WHITE, (0.14, 0.26, 0.3), (0.17, 0, 0.15), bev=0.008, seg=1)
    p.box(NAVY, (0.142, 0.262, 0.05), (0.17, 0, 0.24))


def i2(p):  # 라디오 + 손전등
    p.box(DARKGREY, (0.56, 0.22, 0.36), (0, 0, 0.18), bev=0.03)
    p.box(GRILLE, (0.26, 0.01, 0.2), (-0.1, -0.112, 0.17))
    p.cyl(STEEL, 0.05, 0.03, (0.16, -0.11, 0.2), rot=(90, 0, 0), seg=12)
    p.cyl(STEEL, 0.008, 0.55, (0.22, 0.06, 0.36), rot=(0, 18, 0), seg=6)
    p.lathe(GRILLE, [(0, 0), (0.042, 0), (0.042, 0.32), (0.062, 0.4), (0.062, 0.44), (0, 0.44)], (-0.22, 0.02, 0.405), rot=(0, 90, 0), seg=12)


def i3(p):  # 신분증과 서류(서류철)
    p.box(NAVY, (0.7, 0.05, 0.88), (0, 0, 0.44), bev=0.01, seg=1)
    p.box(PAPER, (0.64, 0.035, 0.9), (0, 0, 0.47))
    p.box(WHITE, (0.3, 0.01, 0.19), (0.12, -0.03, 0.3))
    p.box(DARKGREY, (0.08, 0.012, 0.1), (0.03, -0.033, 0.3))  # 뒷면을 흰 종이 안으로(같은 면이면 깜박임)


def i4(p):  # 비상연락카드(코팅 카드)
    p.box(WHITE, (0.5, 0.02, 0.72), (0, 0, 0.36), bev=0.006, seg=1)
    p.box(ORANGE, (0.504, 0.022, 0.1), (0, 0, 0.66))  # 옆면이 카드와 겹치지 않게 조금 넓게
    for z in (0.5, 0.42, 0.34, 0.26, 0.18):
        p.box(NAVY, (0.36, 0.024, 0.022), (-0.03, 0, z))


def i5(p):  # 방독면
    p.sphere(RUBBER, 0.22, (0, 0, 0.25), scale=(1, 0.75, 1.13), u=14, v=10)
    for sx in (-1, 1):
        p.cyl(GLASS, 0.065, 0.03, (sx * 0.09, -0.135, 0.33), rot=(90, 0, 0), seg=14)
        p.torus(RUBBER, 0.068, 0.014, (sx * 0.09, -0.15, 0.33), rot=(90, 0, 0), seg=14, rseg=5)
    p.cyl(OLIVE_D, 0.09, 0.1, (0, -0.12, 0.12), rot=(90, 0, 0), seg=14)
    p.cyl(STEEL, 0.095, 0.025, (0, -0.2, 0.12), rot=(90, 0, 0), seg=14)  # 끝면이 정화통 끝(-0.22)보다 앞으로
    p.box(WEB, (0.46, 0.03, 0.04), (0, 0.06, 0.38), rot=(0, 0, 0))


def i6(p):  # 갈아입을 옷(개어 쌓음)
    for k, (dx, rz) in enumerate([(0, 0), (0.02, 4), (-0.015, -3)]):
        p.box(CLOTH[k], (0.62, 0.3, 0.1), (dx, 0, 0.05 + k * 0.1), rot=(0, 0, rz), bev=0.035)


for i, f in enumerate([i0, i1, i2, i3, i4, i5, i6]):
    item(i, f)
print("ok", [o.name for o in C.objects])
