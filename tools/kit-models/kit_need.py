# 물·식량 낱개 모델(실물 크기, 미터). 원점=바닥 중앙. 하나씩 따로 GLB로 내보낸다
import os; exec(open(os.path.join(os.path.dirname(__file__), "kit_lib.py"), encoding="utf-8").read())  # 같은 폴더의 도우미
sc = kit_scene()
C = coll(sc, "need")
# 인스턴싱으로 수십~수백 개 그리므로 투과(transmission) 없이 불투명 재질만 쓴다
WATER_O = mat("water_opaque", "C4DAEC", 0.12)
LABEL_BLUE = mat("label_blue", "2F6FB0", 0.5)
FILM_BAND = mat("film_band", "E9EEF2", 0.35)
POUCH = mat("pouch_tan", "B79F70", 0.55)
POUCH_SEAL = mat("pouch_seal", "A48C5E", 0.6)
CAN_LABEL = mat("can_label", "7A3B32", 0.6)


def bottle(p, r, h, x=0.0, y=0.0, seg=12, cap=NAVY, band=LABEL_BLUE):
    # 페트병: 몸통·어깨·목, 뚜껑, 라벨 띠
    neck = r * 0.38
    p.lathe(WATER_O, [(0, 0), (r * 0.9, 0), (r, h * 0.04), (r, h * 0.66), (r * 0.82, h * 0.8), (neck, h * 0.92), (neck, h * 0.96), (0, h * 0.96)], (x, y, 0), seg=seg)
    p.cyl(cap, neck * 1.1, h * 0.06, (x, y, h * 0.94), seg=8)
    p.cyl(band, r * 1.015, h * 0.2, (x, y, h * 0.28), seg=seg, cap=False)


# 2L 6병 묶음: 병 지름 약 10.6cm·높이 약 31cm(일반 2L 페트 크기), 3×2
p = Part()
R2, H2 = 0.053, 0.31
for i, x in enumerate((-2 * R2, 0, 2 * R2)):
    for y in (-R2, R2):
        bottle(p, R2, H2, x, y)
p.box(FILM_BAND, (6 * R2 + 0.004, 4 * R2 + 0.004, 0.05), (0, 0, 0.11))   # 묶음 비닐 띠
p.box(WHITE, (0.03, 4 * R2 + 0.01, 0.004), (0, 0, H2 + 0.002))           # 손잡이 띠
p.to_obj("water_pack", C)

# 500mL 병: 지름 약 6.6cm·높이 약 21cm
p = Part()
bottle(p, 0.033, 0.21, seg=12)
p.to_obj("bottle_500", C)

# 레토르트 파우치(눕힘): 약 13×17cm, 두께 약 2cm
p = Part()
p.box(POUCH, (0.12, 0.155, 0.017), (0, 0, 0.0085), bev=0.006, seg=2)
p.box(POUCH_SEAL, (0.13, 0.17, 0.002), (0, 0, 0.0085))
p.box(ORANGE, (0.12, 0.035, 0.0012), (0, -0.045, 0.0171))
p.box(NAVY, (0.07, 0.04, 0.0012), (0, 0.03, 0.0171))
p.to_obj("retort", C)

# 통조림: 지름 약 8.6cm·높이 약 6cm
p = Part()
p.cyl(STEEL, 0.043, 0.06, seg=16)
p.cyl(CAN_LABEL, 0.0435, 0.042, (0, 0, 0.009), seg=16, cap=False)
p.torus(STEEL, 0.041, 0.003, (0, 0, 0.0595), seg=16, rseg=4)
p.to_obj("can", C)
print("ok", [(o.name, len(o.data.polygons), [round(v, 3) for v in o.dimensions]) for o in C.objects])
