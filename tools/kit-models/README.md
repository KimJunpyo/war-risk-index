# 비상 가방·선반 3D 모델 (Blender 스크립트)

`/emergency` 3D 무대가 쓰는 `frontend/public/models/`의 파일을 만드는 스크립트다(#171).

| 파일 | 내용 |
|---|---|
| `bag.glb` | `bag_body`, `bag_lid`(원점 = 뒤쪽 위 경첩), `item_bag_0..6` |
| `shelf.glb` | `shelf_frame`, `item_stock_0..7` |
| `bag_full.webp`, `shelf_full.webp` | 3D를 못 쓸 때 보여 줄 정지 이미지(물건이 다 든 상태, 투명 바탕, 960×720) |

`item_*` 번호는 `frontend/src/entities/guide/model/kit.ts`의 `GO_BAG_ITEMS`·`STOCK_ITEMS` 순서와 같다. 목록 수가 바뀌면 `tests/test_m20_kit_models.py`가 실패하니, 스크립트의 물건을 고친 뒤 다시 만든다.

## 다시 만들기

Blender 5.3(glTF 내보내기에 Draco 포함)으로 저장소 루트에서 실행한다.

```powershell
blender -b --factory-startup --python tools/kit-models/kit_build.py -- <내보낼 폴더>
```

- 폴더를 빼면 `frontend/public/models/`에 바로 쓴다(네 파일을 덮어씀).
- 정지 이미지는 Cycles로 그린다(바닥 그림자 받이).
- 다 되면 노드 이름을 확인한다: `.venv\Scripts\python.exe -m pytest tests/test_m20_kit_models.py`
- 같은 스크립트라도 Blender 버전에 따라 `.glb` 바이트는 조금 달라질 수 있다. 노드 이름과 원점은 같다.

## 스크립트

- `kit_build.py`: 아래 `kit_bag.py`·`kit_shelf.py`를 불러 두 모델을 내보내고 정지 이미지를 그린다. 카메라 시야각·방향·조명은 시안 3D 무대(three.js) 값을 옮겼다.
- `kit_lib.py`: 저폴리 부품(`Part`)과 공통 재질. 다른 스크립트가 같은 폴더에서 읽는다.
- `kit_bag.py`, `kit_shelf.py`: 가방·선반과 물건.
- 이 저장소에서 아직 쓰지 않는 시안 스크립트(같이 보관): `kit_need.py`·`kit_pouch.py`·`kit_shop.py`(장보기 낱개 모델), `kit_scenes.py`·`kit_render.py`(경보 그림, 실행 전에 전역 `OUT`·`SIZE`·`QUALITY`를 넣어야 함), `kit_zscan.py`(겹친 면 찾기, 전역 `GLBS`). 내보내기 코드는 없다.
