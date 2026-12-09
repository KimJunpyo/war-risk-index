# v9: 3분 카레·짜장 레토르트 파우치 낱개(눕힘, 약 13×17cm, 두께 약 2cm). 원점=바닥 중앙. 상표·글자 없음
import os; exec(open(os.path.join(os.path.dirname(__file__), "kit_lib.py"), encoding="utf-8").read())  # 같은 폴더의 도우미
sc = kit_scene()
C = coll(sc, "pouch")
SEAL = mat("pouch_seal_silver", "B9BEC3", 0.35, 0.6)
CURRY_P = mat("curry_pouch", "D9A41E", 0.45)
JJA_P = mat("jjajang_pouch", "3B2A1E", 0.45)


def pouch(name, body, band):
    p = Part()
    p.box(body, (0.12, 0.155, 0.017), (0, 0, 0.0085), bev=0.006, seg=2)   # 부푼 몸통
    p.box(SEAL, (0.13, 0.17, 0.002), (0, 0, 0.0085))                      # 가장자리 실링
    p.box(band, (0.12, 0.035, 0.0012), (0, -0.045, 0.0171))               # 아래 띠
    p.box(PAPER, (0.06, 0.04, 0.0012), (0, 0.03, 0.0171))                 # 그림 자리(글자 없음)
    p.box(SEAL, (0.02, 0.006, 0.0006), (0.05, 0.08, 0.0098))              # 뜯는 홈 표시
    p.to_obj(name, C)


pouch("curry_pouch", CURRY_P, ORANGE)
pouch("jjajang_pouch", JJA_P, NAVY)
print("ok", [(o.name, len(o.data.polygons), [round(v, 3) for v in o.dimensions]) for o in C.objects])
