# 선반: shelf_frame, item_stock_0..7(원점=바닥 중앙, 제자리). three.js v4 자리와 같은 치수
import os; exec(open(os.path.join(os.path.dirname(__file__), "kit_lib.py"), encoding="utf-8").read())  # 같은 폴더의 도우미
sc = kit_scene()
C = coll(sc, "shelf")
SW, SD, LEVELS, POST_H = 2.8, 1.0, [0.12, 1.12, 2.12], 3.0
ANGLE, PLATE = 0.07, 0.012  # 앵글 폭·두께
SHELF_STEEL = mat("angle_steel", "8E979F", 0.45, 0.7)
BOARD = mat("board", "C9CED3", 0.5, 0.4)
SLOT_HOLE = mat("slot_hole", "3A3F44", 0.8)

# ── 틀: L자 앵글 기둥 4개(구멍 줄) + 판 3장(접은 테두리) + 볼트 + 발 ──
p = Part()
for sx in (-1, 1):
    for sy in (-1, 1):
        cx, cy = sx * SW / 2, sy * SD / 2
        p.box(SHELF_STEEL, (ANGLE, PLATE, POST_H), (cx - sx * ANGLE / 2, cy - sy * PLATE / 2, POST_H / 2))
        p.box(SHELF_STEEL, (PLATE, ANGLE, POST_H), (cx - sx * PLATE / 2, cy - sy * ANGLE / 2, POST_H / 2))
        for k in range(24):
            z = 0.2 + k * 0.12
            p.box(SLOT_HOLE, (0.016, 0.003, 0.05), (cx - sx * ANGLE * 0.55, cy + sy * 0.0005, z))
            p.box(SLOT_HOLE, (0.003, 0.016, 0.05), (cx + sx * 0.0005, cy - sy * ANGLE * 0.55, z))
        p.box(BLACK, (0.09, 0.09, 0.03), (cx - sx * 0.035, cy - sy * 0.035, 0.014), bev=0.01, seg=1)  # 발 바닥을 1mm 내려 기둥 바닥과 겹치지 않게
        for L in LEVELS:
            p.cyl(STEEL, 0.012, 0.012, (cx - sx * ANGLE * 0.5, cy + sy * 0.001, L - 0.02), rot=(-90 * sy, 0, 0), seg=6)
for L in LEVELS:
    p.box(BOARD, (SW - 0.004, SD - 0.004, 0.012), (0, 0, L + 0.019))
    for sy in (-1, 1):
        p.box(BOARD, (SW - 0.004, PLATE, 0.06), (0, sy * (SD / 2 - PLATE / 2 - 0.002), L - 0.005))
    for sx in (-1, 1):
        p.box(BOARD, (PLATE, SD - 0.004, 0.06), (sx * (SW / 2 - PLATE / 2 - 0.002), 0, L - 0.005))
p.to_obj("shelf_frame", C)

TOP = [L + 0.025 for L in LEVELS]
# 자리(x, y, z): 5번 양동이는 선반 옆 바닥, 7번 점검표는 앞 오른쪽 기둥에 건다
SLOT = [(-0.75, 0, TOP[0]), (0.6, 0, TOP[1]), (-0.55, 0, TOP[1]), (0.75, 0, TOP[2]), (-0.7, 0, TOP[2]),
        (2.0, -0.15, 0), (0.7, -0.05, TOP[0]), (1.4, -SD / 2 - 0.012, 1.42)]
CAN_LABEL = mat("can_label", "7A3B32", 0.6)
LABEL_BLUE = mat("label_blue", "2F6FB0", 0.5)
POUCH = [mat("pouch_tan", "B79F70", 0.55), mat("pouch_olive", "6F7452", 0.55)]
STOVE = mat("stove", "DDE2E7", 0.4, 0.3)
BUTANE = mat("butane", "C8551A", 0.4, 0.2)
RED = mat("aid_red", "A33A33", 0.6)
BUCKET = mat("bucket", "5C7FA3", 0.55)
WATER_TOP = mat("water_surface", "3F6E96", 0.08)
FILM = mat("film", "E6EEF5", 0.3, 0.0, 0.35)
CARD = mat("cardboard", "A08660", 0.9)
ALU = mat("alu_tape", "C9CDD1", 0.3, 0.9)
HARD = mat("clipboard", "8A7356", 0.8)
LINE = mat("print_grey", "8F969C", 0.8)


def item(i, build):
    p = Part()
    build(p)
    p.to_obj(f"item_stock_{i}", C, loc=SLOT[i])


def s0(p):  # 2L 6병 묶음
    prof = [(0, 0), (0.13, 0), (0.145, 0.03), (0.145, 0.42), (0.12, 0.5), (0.055, 0.58), (0.055, 0.62), (0, 0.62)]
    for x in (-0.31, 0, 0.31):
        for y in (-0.155, 0.155):
            p.lathe(WATER, prof, (x, y, 0), seg=12)
            p.cyl(NAVY, 0.06, 0.05, (x, y, 0.62), seg=10)
            p.cyl(LABEL_BLUE, 0.147, 0.12, (x, y, 0.2), seg=12, cap=False)
    p.box(WHITE, (0.05, 0.36, 0.012), (0, 0, 0.64))  # 손잡이 띠


def s1(p):  # 통조림·레토르트
    for x in (-0.27, 0, 0.27):
        p.cyl(STEEL, 0.12, 0.2, (x, -0.14, 0))
        p.cyl(CAN_LABEL, 0.123, 0.13, (x, -0.14, 0.035), cap=False)
    p.cyl(STEEL, 0.12, 0.2, (-0.135, -0.14, 0.2))
    p.cyl(CAN_LABEL, 0.123, 0.13, (-0.135, -0.14, 0.235), cap=False)
    for k, x in enumerate((-0.12, 0.2)):
        p.box(POUCH[k], (0.3, 0.05, 0.42), (x, 0.2, 0.21), rot=(-6, 0, 0), bev=0.015, seg=1)


def s2(p):  # 휴대용 가스레인지 + 부탄가스
    p.box(STOVE, (0.7, 0.42, 0.14), (-0.1, 0, 0.07), bev=0.02)
    p.torus(BLACK, 0.13, 0.015, (-0.18, 0, 0.145), seg=16, rseg=5)
    p.cyl(GRILLE, 0.07, 0.02, (-0.18, 0, 0.14), seg=14)
    p.cyl(BLACK, 0.035, 0.03, (0.14, -0.21, 0.07), rot=(90, 0, 0), seg=10)
    for y in (-0.12, 0.0, 0.12):
        p.cyl(BUTANE, 0.055, 0.32, (0.45, y, 0), seg=12)
        p.cyl(BLACK, 0.03, 0.04, (0.45, y, 0.32), seg=8)


def s3(p):  # 양초·라디오·손전등
    for x in (-0.42, -0.3):
        p.cyl(WHITE, 0.045, 0.26, (x, 0, 0), seg=12)
        p.cyl(BLACK, 0.005, 0.025, (x, 0, 0.26), seg=4)
    p.box(DARKGREY, (0.42, 0.16, 0.27), (0.05, 0, 0.135), bev=0.025)
    p.box(GRILLE, (0.2, 0.01, 0.15), (-0.03, -0.082, 0.13))
    p.cyl(STEEL, 0.035, 0.02, (0.17, -0.08, 0.15), rot=(90, 0, 0), seg=10)
    p.lathe(GRILLE, [(0, 0), (0.04, 0), (0.04, 0.28), (0.058, 0.35), (0.058, 0.38), (0, 0.38)], (0.3, -0.05, 0.058), rot=(0, 90, 0), seg=12)


def s4(p):  # 구급함 + 화장지
    p.box(WHITE, (0.52, 0.34, 0.34), (0, 0, 0.17), bev=0.03)
    p.box(RED, (0.18, 0.01, 0.05), (0, -0.172, 0.19))
    p.box(RED, (0.05, 0.01, 0.18), (0, -0.172, 0.19))
    p.box(BLACK, (0.16, 0.03, 0.02), (0, 0, 0.35))
    for z in (0, 0.22):
        p.cyl(WHITE, 0.11, 0.22, (0.44, 0, z), seg=16)
    p.cyl(CARD, 0.035, 0.004, (0.44, 0, 0.44), seg=10)


def s5(p):  # 생활용수 양동이(두께 있는 통 + 물 + 손잡이)
    p.lathe(BUCKET, [(0, 0), (0.25, 0), (0.32, 0.6), (0.335, 0.62), (0.31, 0.6), (0.235, 0.03), (0, 0.03)], seg=20)
    p.cyl(WATER_TOP, 0.288, 0.004, (0, 0, 0.45), seg=20)
    p.torus(STEEL, 0.33, 0.01, (0, 0, 0.58), rot=(90, 0, 0), seg=14, rseg=4, arc=math.pi)


def s6(p):  # 비닐 롤 + 알루미늄 테이프
    p.cyl(FILM, 0.1, 0.8, (-0.45, 0, 0.1), rot=(0, 90, 0), seg=16)
    p.cyl(CARD, 0.035, 0.82, (-0.46, 0, 0.1), rot=(0, 90, 0), seg=10)
    p.torus(ALU, 0.095, 0.035, (0.48, -0.15, 0.13), rot=(90, 0, 0), seg=16, rseg=6)


def s7(p):  # 유통기한 점검표(클립보드, 끈으로 기둥에 걸림)
    p.box(HARD, (0.4, 0.015, 0.56), (0, 0, 0.28), bev=0.006, seg=1)
    p.box(PAPER, (0.36, 0.018, 0.46), (0, 0, 0.25))
    p.box(STEEL, (0.14, 0.03, 0.05), (0, 0, 0.54), bev=0.008, seg=1)
    p.box(NAVY, (0.2, 0.02, 0.04), (0, 0, 0.44))
    for z in (0.36, 0.29, 0.22, 0.15):
        p.box(GREEN, (0.03, 0.02, 0.03), (-0.13, 0, z))
        p.box(LINE, (0.22, 0.02, 0.012), (0.03, 0, z))
    for sx in (-1, 1):
        p.cyl(WEB, 0.004, 0.17, (sx * 0.05, 0.005, 0.56), rot=(0, sx * -17, 0), seg=4)


for i, f in enumerate([s0, s1, s2, s3, s4, s5, s6, s7]):
    item(i, f)
print("ok", [o.name for o in C.objects])
