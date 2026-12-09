# 장보기 뷰어용 판매 단위 모델(실물 크기 어림, 미터). 원점=바닥 중앙. 상표·글자 없음
import os; exec(open(os.path.join(os.path.dirname(__file__), "kit_lib.py"), encoding="utf-8").read())  # 같은 폴더의 도우미
sc = kit_scene()
C = coll(sc, "shop")
TUNA_LID = mat("tuna_lid", "C9CDD1", 0.3, 0.85)
TUNA_LABEL = mat("tuna_label", "2F6FB0", 0.55)
HAM_LABEL = mat("ham_label", "1B3A6B", 0.55)
FILM = mat("shrink_film", "E9EEF2", 0.25)
KHAKI = mat("geonbbang_bag", "8C7B55", 0.7)
CREAM = mat("cracker_cream", "E7DCC2", 0.7)
NUT = mat("nut_pouch", "6F7452", 0.6)
CURRY = mat("curry_box", "C49A2C", 0.6)
RICE_TRAY = mat("rice_tray", "F2F2EE", 0.45)
RICE_FILM = mat("rice_film", "D9DDE1", 0.3)
RAMEN = mat("ramen_bag", "8E3B2E", 0.45)
STOVE = mat("stove", "DDE2E7", 0.4, 0.3)
BUTANE = mat("butane", "C8551A", 0.4, 0.2)
PAPER_BAND = mat("paper_band", "E6E0D2", 0.85)
CARD = mat("cardboard", "A08660", 0.9)
TAPE = mat("carton_tape", "8C7148", 0.6)


def tuna(p, z):  # 납작한 원통 참치캔(손으로 따는 고리 뚜껑)
    p.cyl(STEEL, 0.043, 0.036, (0, 0, z), seg=18)
    p.cyl(TUNA_LABEL, 0.0435, 0.024, (0, 0, z + 0.006), seg=18, cap=False)
    p.cyl(TUNA_LID, 0.04, 0.002, (0, 0, z + 0.036), seg=18)
    p.torus(STEEL, 0.012, 0.0025, (0.018, 0, z + 0.039), seg=10, rseg=4)


def ham(p, z):  # 사각 햄캔(둥근 모서리)
    p.box(STEEL, (0.1, 0.06, 0.055), (0, 0, z + 0.0275), bev=0.008, seg=2)
    p.box(HAM_LABEL, (0.101, 0.061, 0.03), (0, 0, z + 0.0275))
    p.torus(STEEL, 0.012, 0.0025, (0.03, 0, z + 0.058), seg=10, rseg=4)


def build():
    p = Part()                                    # 참치캔 3캔 묶음(세로로 쌓고 비닐)
    for k in range(3): tuna(p, k * 0.037)
    p.cyl(FILM, 0.045, 0.05, (0, 0, 0.03), seg=18, cap=False)
    p.to_obj("tuna_3", C)

    p = Part()                                    # 햄캔 3캔 묶음
    for k in range(3): ham(p, k * 0.056)
    p.box(FILM, (0.104, 0.064, 0.06), (0, 0, 0.084))
    p.to_obj("ham_3", C)

    p = Part()                                    # 건빵 봉지(눕힘, 베개 모양)
    p.box(KHAKI, (0.15, 0.21, 0.045), (0, 0, 0.0225), bev=0.02, seg=3)
    p.box(KHAKI, (0.15, 0.012, 0.004), (0, 0.11, 0.0225)); p.box(KHAKI, (0.15, 0.012, 0.004), (0, -0.11, 0.0225))
    p.box(PAPER, (0.08, 0.06, 0.001), (0, 0.02, 0.0455))
    p.to_obj("geonbbang", C)

    p = Part()                                    # 크래커 상자(눕힘)
    p.box(CREAM, (0.2, 0.13, 0.05), (0, 0, 0.025), bev=0.003, seg=1)
    p.box(NAVY, (0.2, 0.05, 0.0008), (0, -0.03, 0.0503))
    p.to_obj("cracker", C)

    p = Part()                                    # 견과 소포장(눕힘)
    p.box(NUT, (0.09, 0.12, 0.018), (0, 0, 0.009), bev=0.007, seg=2)
    p.box(NUT, (0.09, 0.008, 0.003), (0, 0.062, 0.009))
    p.box(PAPER, (0.05, 0.04, 0.001), (0, -0.01, 0.0185))
    p.to_obj("nuts", C)

    p = Part()                                    # 3분 카레 종이 상자(눕힘)
    p.box(CURRY, (0.13, 0.17, 0.035), (0, 0, 0.0175), bev=0.002, seg=1)
    p.box(ORANGE, (0.13, 0.04, 0.0008), (0, 0.055, 0.0354))
    p.box(PAPER, (0.07, 0.06, 0.0008), (0, -0.02, 0.0354))
    p.to_obj("curry_box", C)

    p = Part()                                    # 즉석밥 3개입(사각 트레이+필름, 쌓고 띠)
    for k in range(3):
        z = k * 0.042
        p.lathe(RICE_TRAY, [(0, 0), (0.05, 0), (0.06, 0.038), (0.066, 0.04), (0, 0.04)], (0, 0, z), rot=(0, 0, 45), seg=4)
        p.box(RICE_FILM, (0.094, 0.094, 0.0015), (0, 0, z + 0.0405))
    p.box(PAPER_BAND, (0.096, 0.03, 0.128), (0, 0, 0.065))        # 바닥을 1mm 띄워 트레이 바닥과 겹치지 않게
    p.to_obj("rice_3", C)

    p = Part()                                    # 봉지라면 5개입 묶음(봉지 5개를 2단으로 + 겉 띠)
    for k, (x, z) in enumerate([(-0.13, 0), (0, 0), (0.13, 0), (-0.065, 0.06), (0.065, 0.06)]):
        p.box(RAMEN, (0.125, 0.175, 0.058), (x, 0, z + 0.029), bev=0.018, seg=2)
    p.box(PAPER_BAND, (0.4, 0.06, 0.002), (0, 0, 0.121))
    p.to_obj("ramen_5", C)

    p = Part()                                    # 휴대용 가스레인지
    p.box(STOVE, (0.34, 0.28, 0.1), (0, 0, 0.05), bev=0.012)
    p.box(GRILLE, (0.2, 0.2, 0.004), (-0.04, 0, 0.1025))          # 본체 윗면(0.100)보다 위: 0.1005~0.1045
    p.torus(BLACK, 0.07, 0.008, (-0.04, 0, 0.108), seg=14, rseg=4)
    for a in range(4):
        p.box(BLACK, (0.012, 0.09, 0.012), (-0.04, 0, 0.11), rot=(0, 0, a * 45))
    p.cyl(BLACK, 0.018, 0.02, (0.12, -0.14, 0.05), rot=(90, 0, 0), seg=10)
    p.box(DARKGREY, (0.08, 0.2, 0.062), (0.12, 0.02, 0.071))      # 조작부 판 윗면 0.102(본체 윗면과 같은 높이면 깜박임)
    p.to_obj("gas_stove", C)

    p = Part()                                    # 부탄가스 4개 묶음(종이 띠)
    for x in (-0.099, -0.033, 0.033, 0.099):
        p.cyl(BUTANE, 0.032, 0.17, (x, 0, 0), seg=12)
        p.cyl(STEEL, 0.022, 0.02, (x, 0, 0.17), seg=10)
        p.cyl(BLACK, 0.01, 0.012, (x, 0, 0.19), seg=6)
    p.box(PAPER_BAND, (0.27, 0.068, 0.07), (0, 0, 0.07))
    p.to_obj("butane_4", C)

    p = Part()                                    # 상자(개수가 많을 때 대신 보임)
    p.box(CARD, (0.4, 0.3, 0.26), (0, 0, 0.13), bev=0.004, seg=1)
    p.box(TAPE, (0.06, 0.302, 0.002), (0, 0, 0.261))
    p.box(TAPE, (0.06, 0.002, 0.06), (0, -0.151, 0.23))
    p.to_obj("carton", C)


build()
print("ok", [(o.name, len(o.data.polygons), [round(v, 3) for v in o.dimensions]) for o in C.objects])
